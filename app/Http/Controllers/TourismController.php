<?php

namespace App\Http\Controllers;

use App\Services\TourismGuide;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TourismController extends Controller
{
    public function __construct(private TourismGuide $guide) {}

    public function index(Request $request): Response
    {
        if ($request->header('X-Inertia')) {
            return Inertia::location($request->getRequestUri());
        }

        $manifest = json_decode(File::get(public_path('turismo-assets/manifest-vite.json')), true, flags: JSON_THROW_ON_ERROR);

        return response()->view('tourism', ['bundle' => $manifest['index.html']])->header('Cache-Control', 'private, no-store');
    }

    public function identity(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'admin' => $user?->can('manage-tourism') ? [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->isSuperAdmin() ? 'superadmin' : 'editor',
            ] : null,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function section(string $section): JsonResponse
    {
        return response()->json($this->guide->section($section))->header('Cache-Control', 'no-store');
    }

    public function save(Request $request, string $section): JsonResponse
    {
        $key = TourismGuide::SECTIONS[$section];
        $rules = [$key => ['present', 'array', 'max:1500'], 'baseRevision' => ['required', 'integer', 'min:0']];
        if ($section !== 'site-config') {
            $rules[$key][] = 'list';
            $rules["{$key}.*.id"] = ['required', 'string', 'max:160', 'distinct:strict'];
            $name = $key === 'places' ? 'name' : 'title';
            $rules["{$key}.*.{$name}"] = ['required', 'string', 'max:250'];
        }
        $request->validate($rules);
        $data = $request->input($key);
        abort_if(strlen(json_encode($data, JSON_THROW_ON_ERROR)) > 2 * 1024 * 1024, 413);

        return response()->json(['success' => true, 'revisionTimestamp' => $this->guide->save($section, $data, $request->integer('baseRevision'))]);
    }

    public function upload(Request $request): JsonResponse
    {
        $input = $request->validate(['dataUrl' => ['required', 'string', 'max:14000000']]);
        abort_unless(preg_match('/\Adata:image\/(jpeg|webp|png);base64,([a-zA-Z0-9+\/=]+)\z/D', $input['dataUrl'], $matches) === 1, 415);
        $bytes = base64_decode($matches[2], true);
        abort_if($bytes === false || strlen($bytes) > 10 * 1024 * 1024, 413);
        $image = @getimagesizefromstring($bytes);
        $extension = ['image/jpeg' => 'jpg', 'image/webp' => 'webp', 'image/png' => 'png'][$image['mime'] ?? ''] ?? null;
        abort_unless($extension && $image['mime'] === 'image/'.$matches[1] && max($image[0], $image[1]) <= 8000, 415);

        $name = 'fray_'.Str::uuid().'.'.$extension;
        abort_unless(Storage::disk('local')->put('turismo/uploads/'.$name, $bytes), 500);

        return response()->json(['success' => true, 'url' => route('tourism.uploaded', $name, absolute: false)], 201);
    }

    public function uploaded(string $name): StreamedResponse|BinaryFileResponse
    {
        $disk = Storage::disk('local');
        $path = 'turismo/uploads/'.$name;
        $headers = ['Cache-Control' => 'public, max-age=31536000, immutable', 'X-Content-Type-Options' => 'nosniff'];
        if ($disk->exists($path)) {
            return $disk->response($path, headers: $headers);
        }
        $original = public_path('turismo-assets/uploads/'.$name);
        abort_unless(is_file($original), 404);

        return response()->file($original, $headers);
    }

    public function visit(Request $request): JsonResponse
    {
        $event = $request->validate([
            'type' => ['required', Rule::in(['visit', 'section', 'place_view'])],
            'device' => ['required', Rule::in(['mobile', 'desktop'])],
            'target' => ['nullable', 'string', 'max:80', 'regex:/\A[a-z\d_-]+\z/i'],
            'label' => ['nullable', 'string', 'max:120'],
        ]);
        DB::table('tourism_visits')->insert([...$event, 'created_at' => now()->utc()]);

        return response()->json(['success' => true]);
    }

    public function statistics(): JsonResponse
    {
        return response()->json($this->guide->statistics())->header('Cache-Control', 'private, no-store');
    }

    public function resetStatistics(): JsonResponse
    {
        DB::table('tourism_visits')->delete();

        return response()->json(['success' => true]);
    }

    public function estimate(Request $request): JsonResponse
    {
        $input = $request->validate([
            'origin.lat' => ['required', 'numeric', 'between:-90,90'],
            'origin.lng' => ['required', 'numeric', 'between:-180,180'],
            'destination.lat' => ['required', 'numeric', 'between:-90,90'],
            'destination.lng' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0'],
        ]);
        $origin = $input['origin'];
        $destination = $input['destination'];
        $a = sin(deg2rad($destination['lat'] - $origin['lat']) / 2) ** 2
            + cos(deg2rad($origin['lat'])) * cos(deg2rad($destination['lat']))
            * sin(deg2rad($destination['lng'] - $origin['lng']) / 2) ** 2;
        $distance = 6371000 * 2 * asin(sqrt(min(1, $a)));
        $meters = (int) round($distance * ($distance < 1000 ? 1.2 : 1.28));
        $walking = max(1, (int) round($meters / 75));
        $driving = max(1, (int) round($meters / (38000 / 60)));
        $source = 'topographical_model';
        $apiKey = config('services.tourism.routes_key');
        if ($apiKey) {
            [$meters, $walking, $driving, $source] = $this->googleEstimate($origin, $destination, $apiKey, $meters, $walking, $driving);
        }
        $formatted = $meters < 1000 ? max(10, round($meters / 10) * 10).' m' : number_format($meters / 1000, 1, '.', '').' km';

        return response()->json(['success' => true, 'estimate' => [
            'distanceMeters' => $meters,
            'distanceKm' => round($meters / 1000, 1),
            'formattedDistance' => $formatted,
            'walkingDurationMinutes' => $walking,
            'drivingDurationMinutes' => $driving,
            'formattedWalking' => $walking.' min caminando',
            'formattedDriving' => $driving.' min en auto',
            'summaryText' => "A {$formatted} de tu ubicación · {$walking} min caminando · {$driving} min en auto",
            'isEstimateAccurate' => ($input['accuracy'] ?? 0) <= 100,
            'source' => $source,
        ]]);
    }

    /**
     * @param  array{lat:float,lng:float}  $origin
     * @param  array{lat:float,lng:float}  $destination
     * @return array{int,int,int,string}
     */
    private function googleEstimate(array $origin, array $destination, string $key, int $meters, int $walking, int $driving): array
    {
        $source = 'topographical_model';
        $location = fn (array $point): array => ['location' => ['latLng' => ['latitude' => (float) $point['lat'], 'longitude' => (float) $point['lng']]]];
        try {
            $geography = ['origin' => $location($origin), 'destination' => $location($destination)];
            $endpoint = 'https://routes.googleapis.com/directions/v2:computeRoutes';
            $client = Http::connectTimeout(2)->timeout(3)->withHeaders(['X-Goog-Api-Key' => $key, 'X-Goog-FieldMask' => 'routes.duration,routes.distanceMeters']);
            $drive = $client->post($endpoint, [...$geography, 'travelMode' => 'DRIVE'])->json('routes.0');
            if (isset($drive['distanceMeters'], $drive['duration'])) {
                $meters = (int) $drive['distanceMeters'];
                $driving = max(1, (int) round((float) $drive['duration'] / 60));
                $source = 'google_routes_api';
            }
            $walk = $client->post($endpoint, [...$geography, 'travelMode' => 'WALK'])->json('routes.0.duration');
            if (is_string($walk)) {
                $walking = max(1, (int) round((float) $walk / 60));
            }
        } catch (ConnectionException) {
            return [$meters, $walking, $driving, $source];
        }

        return [$meters, $walking, $driving, $source];
    }
}
