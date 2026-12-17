<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveOfficialBulletinRequest;
use App\Models\OfficialBulletin;
use App\Support\LocalDateTime;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OfficialBulletinController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/bulletins', [
            'bulletins' => $this->entries(false),
            'currentPeriod' => LocalDateTime::today()->format('Y-m'),
        ]);
    }

    public function archive(): Response
    {
        return Inertia::render('boletin', ['bulletins' => $this->entries(true)]);
    }

    /** @return list<array<string,mixed>> */
    private function entries(bool $publishedOnly): array
    {
        return OfficialBulletin::query()->when($publishedOnly, fn ($query) => $query->where('published', true))->orderByDesc('issued_on')->orderByDesc('id')->get()->map(function (OfficialBulletin $bulletin): array {
            $path = $bulletin->path;

            return [...$bulletin->only(['id', 'number', 'issued_on', 'title', 'published']), 'href' => $path && ! str_starts_with($path, '/assets/') ? route('bulletin.document', $bulletin, absolute: false) : $path];
        })->all();
    }

    public function document(OfficialBulletin $bulletin): StreamedResponse
    {
        abort_unless($bulletin->published || request()->user()?->can('manage-bulletins'), 404);
        $path = $bulletin->path;
        abort_unless($path && str_starts_with($path, 'bulletins/') && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, 'boletin-'.$bulletin->id.'.pdf', ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function store(SaveOfficialBulletinRequest $request): RedirectResponse
    {
        return $this->save($request, new OfficialBulletin);
    }

    public function update(SaveOfficialBulletinRequest $request, OfficialBulletin $bulletin): RedirectResponse
    {
        return $this->save($request, $bulletin);
    }

    private function save(SaveOfficialBulletinRequest $request, OfficialBulletin $bulletin): RedirectResponse
    {
        $data = $request->safe()->only(['number', 'issued_on', 'title', 'published']);
        $oldPath = $bulletin->path;

        if ($request->hasFile('pdf')) {
            $data['path'] = $request->file('pdf')->store('bulletins', 'local');
            abort_unless($data['path'], 500);
        }
        $bulletin->fill($data)->saveOrFail();
        if ($oldPath && $oldPath !== $bulletin->path && str_starts_with($oldPath, 'bulletins/')) {
            Storage::disk('local')->delete($oldPath);
        }

        return back()->with('success', 'Cambios guardados.');
    }
}
