<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveWebsiteSectionRequest;
use App\Services\Website;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class WebsiteController extends Controller
{
    public function index(Request $request, Website $website): Response
    {
        return Inertia::render('admin/website', ['sections' => $website->sections($request->user())]);
    }

    public function save(SaveWebsiteSectionRequest $request, string $section, Website $website): RedirectResponse
    {
        $disk = Storage::disk('local');
        $created = [];
        $removed = [];
        try {
            DB::transaction(function () use ($request, $section, $website, &$created, &$removed): void {
                $row = DB::table('website_sections')->where('key', $section)->lockForUpdate()->firstOrFail();
                if ((int) $row->revision !== $request->integer('revision')) {
                    throw ValidationException::withMessages(['revision' => 'Otra persona modificó esta sección. Recargá la página antes de guardar.']);
                }
                $definition = $website->definitions()[$section];
                $old = collect($row->items === null ? $definition['items'] : json_decode($row->items, true, flags: JSON_THROW_ON_ERROR))->keyBy('id');
                $items = $request->validated('items');
                foreach ($items as &$item) {
                    $id = $item['id'];
                    $image = ($item['removeImage'] ?? false) ? null : ($old->get($id)['image'] ?? null);
                    unset($item['removeImage'],$item['image']);
                    if ($photo = $request->file('photos.'.$id)) {
                        $path = $photo->store('website', 'local');
                        if (! $path) {
                            throw ValidationException::withMessages(['photos' => 'No se pudo guardar la imagen.']);
                        }
                        $created[] = $path;
                        $image = route('website.photo', ['section' => $section, 'file' => basename($path)], absolute: false);
                    }
                    if ($image) {
                        $item['image'] = $image;
                    }
                    $item['visible'] = (bool) $item['visible'];
                }
                unset($item);
                $removed = array_diff($old->pluck('image')->filter()->all(), array_column($items, 'image'));
                DB::table('website_sections')->where('key', $section)->update(['items' => json_encode($items, JSON_THROW_ON_ERROR), 'revision' => $row->revision + 1, 'updated_at' => now()]);
            });
        } catch (Throwable $exception) {
            $disk->delete($created);
            throw $exception;
        }
        foreach ($removed as $url) {
            if (str_starts_with($url, '/sitio/imagenes/')) {
                $disk->delete('website/'.basename($url));
            }
        }

        return to_route('admin.website.index');
    }

    public function photo(Request $request, string $section, string $file, Website $website): StreamedResponse
    {
        $definition = $website->definitions()[$section] ?? null;
        abort_unless($definition, 404);
        $items = json_decode(DB::table('website_sections')->where('key', $section)->value('items') ?? '[]', true, flags: JSON_THROW_ON_ERROR);
        $item = collect($items)->firstWhere('image', '/'.$request->path());
        abort_unless($item && ($item['visible'] || ($request->user() && $website->canEdit($request->user(), $definition['area']))), 404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists('website/'.$file), 404);

        return $disk->response('website/'.$file,null,['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
