<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveProcurementRequest;
use App\Models\Procurement;
use App\Support\LocalDateTime;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ProcurementController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/procurements', [
            'items' => $this->entries(false),
            'kinds' => Procurement::KINDS,
            'statuses' => Procurement::STATUSES,
            'documents' => Procurement::DOCUMENTS,
        ]);
    }

    public function archive(): Response
    {
        return Inertia::render('procurements', ['items' => $this->entries(true), 'documents' => Procurement::DOCUMENTS]);
    }

    /** @return list<array<string,mixed>> */
    private function entries(bool $public): array
    {
        $now = now(LocalDateTime::TIMEZONE)->format('Y-m-d\TH:i');

        return Procurement::query()->when($public, fn ($query) => $query->where('published', true))
            ->orderByDesc('issued_on')->orderByDesc('id')->get()
            ->map(function (Procurement $item) use ($now): array {
                $links = [];
                foreach ($item->documents ?? [] as $key => $path) {
                    $links[$key] = str_starts_with($path, '/assets/') ? $path : route('procurements.document', [$item, $key], absolute: false);
                }
                $expired = $item->status === 'Recepción de ofertas' && $item->opening && $item->opening <= $now;

                return [...$item->except(['documents', 'created_at', 'updated_at']), 'links' => $links,
                    'display_status' => $expired ? 'Fecha de apertura pasada' : $item->status,
                    'updated' => $item->updated_at?->timezone(LocalDateTime::TIMEZONE)->format('Y-m-d') ?? $item->issued_on];
            })->all();
    }

    public function document(Procurement $procurement, string $kind): StreamedResponse
    {
        abort_unless($procurement->published || request()->user()?->can('manage-procurements'), 404);
        $path = $procurement->documents[$kind] ?? null;
        abort_unless($path && str_starts_with($path, 'procurements/') && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, 'contratacion-'.$procurement->id.'-'.$kind.'.pdf', ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function store(SaveProcurementRequest $request): RedirectResponse
    {
        return $this->save($request, new Procurement);
    }

    public function update(SaveProcurementRequest $request, Procurement $procurement): RedirectResponse
    {
        return $this->save($request, $procurement);
    }

    private function save(SaveProcurementRequest $request, Procurement $procurement): RedirectResponse
    {
        $original = $procurement->documents ?? [];
        $documents = array_diff_key($original, array_flip($request->validated('remove', [])));
        $disk = Storage::disk('local');
        try {
            foreach ($request->validated('uploads', []) as $key => $file) {
                $path = $file->store('procurements', 'local');
                abort_unless($path, 500);
                $documents[$key] = $path;
            }
            $procurement->fill($request->safe()->except(['uploads', 'remove']));
            $procurement->documents = $documents;
            $procurement->saveOrFail();
        } catch (Throwable $error) {
            $disk->delete(array_diff($documents, $original));
            throw $error;
        }
        foreach (array_diff($original, $documents) as $path) {
            if (str_starts_with($path, 'procurements/')) {
                $disk->delete($path);
            }
        }

        return back()->with('success','Contratación guardada.');
    }
}
