<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterWorkshopRequest;
use App\Http\Requests\SelectWorkshopsRequest;
use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use App\Services\MiCatamarca;
use App\Services\ProcedureCatalog;
use App\Services\WorkshopEnrollment;
use App\Services\WorkshopProfiles;
use App\Support\CitizenIdentity;
use App\Support\LocalDateTime;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkshopRegistrationController extends Controller
{
    public function __construct(private WorkshopProfiles $profiles, private WorkshopEnrollment $enrollment) {}

    public function index(Request $request, ProcedureCatalog $catalog, MiCatamarca $provider): Response
    {
        $procedure = $catalog->get('talleres');
        $identity = CitizenIdentity::verifiedTutor($request);
        $legacyKeys = $identity ? $this->importedParticipants($identity['dni']) : collect();
        $records = $identity ? WorkshopRegistration::query()
            ->where(function (Builder $query) use ($identity, $legacyKeys): void {
                $query->where('user_id', $identity['id'])->orWhere(function (Builder $legacy) use ($legacyKeys): void {
                    $legacy->whereNotNull('legacy_key')->whereIn('participant_key', $legacyKeys);
                });
            })
            ->whereNotNull('participant_key')
            ->with('workshop')
            ->latest('id')
            ->get()
            ->map(fn (WorkshopRegistration $record): array => [
                'participant' => $record->participant_key,
                'name' => $record->data['name'],
                'workshop' => $record->workshop,
            ]) : collect();
        abort_if($procedure['status'] === 'draft' && $records->isEmpty(), 404);

        $review = $identity ? $request->session()->get('workshops.review') : null;
        $selection = null;
        if ($review && $review['user'] === $identity['id'] && $review['expires'] >= now()->timestamp) {
            $profile = WorkshopProfile::where('owner_key', WorkshopRegistration::participantKey($identity['dni']))->find($review['id']);
            if ($profile && hash_equals($review['version'], hash('sha256', $profile->getRawOriginal('data')))) {
                $selection = [
                    'token' => $review['token'],
                    'name' => $profile->data['name'],
                    'dni' => $profile->data['dni'],
                    'age' => WorkshopProfile::age($profile->data['birth']),
                    'registered' => $records->where('participant', $profile->participant_key)->pluck('workshop.id')->values(),
                ];
            }
        }

        return Inertia::render('workshops/public', [
            'workshops' => $procedure['status'] === 'draft' ? [] : Workshop::query()->withCount('registrations')->orderBy('name')->get(),
            'published' => $procedure['status'] === 'published',
            'procedureForm' => $procedure['form'],
            'identity' => $identity,
            'profiles' => $identity ? $this->profiles->available($identity['dni'], $procedure['form']['version']) : [],
            'selection' => $selection,
            'registered' => $request->session()->get('workshops.registered', 0),
            'credentials' => $this->credentials($records),
            'today' => LocalDateTime::today()->format('Y-m-d'),
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $request->user() === null && $provider->portalOrigin() !== null,
            'signedIn' => $request->user() !== null,
        ]);
    }

    /**
     * @param  Collection<int, array{participant:string, name:string, workshop:Workshop}>  $records
     * @return list<array{name:string, workshops:list<Workshop>, qr:string}>
     */
    private function credentials(Collection $records): array
    {
        if ($records->isEmpty()) {
            return [];
        }

        $groups = $records->groupBy('participant');
        $query = DB::table('workshop_credentials')->whereIn('participant_key', $groups->keys());
        $references = $query->pluck('reference', 'participant_key');
        $missing = $groups->keys()->diff($references->keys());
        if ($missing->isNotEmpty()) {
            DB::table('workshop_credentials')->insertOrIgnore($missing->map(fn (string $key): array => [
                'participant_key' => $key,
                'reference' => (string) Str::uuid(),
            ])->values()->all());
            $references = $query->pluck('reference', 'participant_key');
        }

        $writer = new Writer(new ImageRenderer(new RendererStyle(480), new SvgImageBackEnd));

        return $groups->map(fn (Collection $items, string $key): array => [
            'name' => $items->first()['name'],
            'workshops' => $items->pluck('workshop')->all(),
            'qr' => 'data:image/svg+xml;base64,'.base64_encode($writer->writeString($references[$key])),
        ])->values()->all();
    }

    public function review(RegisterWorkshopRequest $request, ProcedureCatalog $catalog): RedirectResponse
    {
        $data = [...$request->validated(), 'submission' => $catalog->submission('talleres', $request)];
        $profile = $this->profiles->save($request->user()->dni, $data);

        return $this->startSelection($request, $profile);
    }

    public function reuse(Request $request, ProcedureCatalog $catalog, int $profile): RedirectResponse
    {
        $procedure = $catalog->get('talleres');
        abort_unless($procedure['status'] === 'published', 403);
        $saved = WorkshopProfile::where('owner_key', WorkshopRegistration::participantKey($request->user()->dni))->findOrFail($profile);
        if (! $this->profiles->canReuse($saved, $procedure['form']['version'])) {
            throw ValidationException::withMessages(['profile' => 'La ficha necesita una actualización. Revisá los datos antes de continuar.']);
        }

        return $this->startSelection($request, $saved);
    }

    private function startSelection(Request $request, WorkshopProfile $profile): RedirectResponse
    {
        $request->session()->put('workshops.review', [
            'user' => $request->user()->id, 'id' => $profile->id, 'token' => Str::random(48),
            'expires' => now()->addMinutes(30)->timestamp, 'version' => hash('sha256', $profile->getRawOriginal('data')),
        ]);

        return to_route('workshops.index');
    }

    public function enroll(SelectWorkshopsRequest $request, ProcedureCatalog $catalog): RedirectResponse
    {
        $review = $request->session()->get('workshops.review');
        $identity = CitizenIdentity::verifiedTutor($request);
        $expired = ValidationException::withMessages(['token' => 'Volvé a confirmar la ficha antes de inscribirte.']);
        if (! $review || $review['user'] !== $identity['id'] || $review['expires'] < now()->timestamp || ! hash_equals($review['token'], $request->validated('token'))) {
            throw $expired;
        }
        $procedure = $catalog->get('talleres');
        abort_unless($procedure['status'] === 'published', 403);
        $ids = $request->validated('workshops');
        DB::transaction(function () use ($request, $identity, $review, $expired, $ids, $procedure): void {
            $profile = WorkshopProfile::query()->where('owner_key', WorkshopRegistration::participantKey($identity['dni']))->lockForUpdate()->find($review['id']);
            if (! $profile || ! hash_equals($review['version'], hash('sha256', $profile->getRawOriginal('data'))) || ($profile->data['submission']['version'] ?? 1) !== $procedure['form']['version']) {
                throw $expired;
            }
            $this->enrollment->register($ids, $identity, [
                ...$profile->data,
                'image_consent' => true,
                'image_notice' => $request->validated('image_notice'),
            ]);
        }, 3);
        $request->session()->forget('workshops.review');

        return to_route('workshops.index')->with('workshops.registered', count($ids));
    }

    public function store(RegisterWorkshopRequest $request, Workshop $workshop, ProcedureCatalog $catalog): RedirectResponse
    {
        $data = [...$request->validated(), 'submission' => $catalog->submission('talleres', $request)];
        DB::transaction(function () use ($request, $workshop, $data): void {
            $this->profiles->save($request->user()->dni, $data);
            $this->enrollment->register([$workshop->id], CitizenIdentity::verifiedTutor($request), $data);
        });

        return to_route('workshops.index');
    }

    /** @return Collection<int,string> */
    private function importedParticipants(string $dni): Collection
    {
        return WorkshopProfile::query()
            ->where('owner_key', WorkshopRegistration::participantKey($dni))
            ->whereIn('source', ['talleres_2026', 'colonias_2026'])
            ->get()
            ->filter(fn (WorkshopProfile $profile): bool => ($profile->participant_key === $profile->owner_key) === (WorkshopProfile::age($profile->data['birth']) >= 18))
            ->pluck('participant_key');
    }
}
