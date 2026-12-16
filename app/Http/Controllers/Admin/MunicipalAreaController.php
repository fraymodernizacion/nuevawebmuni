<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveMunicipalAreaRequest;
use App\Models\MunicipalArea;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MunicipalAreaController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/organization', ['areas' => $this->entries(false)]);
    }

    public function directory(): Response
    {
        return Inertia::render('cabinet', ['areas' => $this->entries(true)]);
    }

    /** @return list<array<string,mixed>> */
    private function entries(bool $publishedOnly): array
    {
        return MunicipalArea::query()->when($publishedOnly, fn ($query) => $query->where('published', true))->orderBy('sort_order')->orderBy('name')->get()->map(function (MunicipalArea $area): array {
            $path = $area->photo;

            return [...$area->only(['id', 'name', 'sort_order', 'description', 'people', 'published', 'featured']), 'photo' => $path && ! str_starts_with($path, '/assets/') ? route('cabinet.photo', $area, absolute: false) : $path];
        })->all();
    }

    public function photo(MunicipalArea $area): StreamedResponse
    {
        abort_unless($area->published || request()->user()?->can('manage-organization'), 404);
        $path = $area->photo;
        abort_unless($path && str_starts_with($path, 'cabinet/') && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function store(SaveMunicipalAreaRequest $request): RedirectResponse
    {
        return $this->save($request, new MunicipalArea);
    }

    public function update(SaveMunicipalAreaRequest $request, MunicipalArea $area): RedirectResponse
    {
        return $this->save($request, $area);
    }

    private function save(SaveMunicipalAreaRequest $request, MunicipalArea $area): RedirectResponse
    {
        $data = $request->safe()->only(['name', 'sort_order', 'description', 'people', 'published']);
        $oldPath = $area->photo;
        if ($request->boolean('remove_photo')) {
            $data['photo'] = null;
        }
        if ($request->hasFile('image')) {
            $data['photo'] = $request->file('image')->store('cabinet', 'local');
            abort_unless($data['photo'], 500);
        }
        $area->fill($data)->saveOrFail();
        if ($oldPath && $oldPath !== $area->photo && str_starts_with($oldPath, 'cabinet/')) {
            Storage::disk('local')->delete($oldPath);
        }

        return back()->with('success','Cambios guardados.');
    }
}
