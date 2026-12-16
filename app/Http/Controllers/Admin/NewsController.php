<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveNewsRequest;
use App\Models\NewsArticle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class NewsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/news/index', [
            'items' => NewsArticle::query()->latest('updated_at')->latest('publish_at')->get()->map->summaryCard(),
        ]);
    }

    public function archive(): Response
    {
        return Inertia::render('news', [
            'items' => NewsArticle::visible()->latest('publish_at')->latest('id')->get()->map->summaryCard(),
            'article' => null,
        ]);
    }

    public function show(NewsArticle $article): Response
    {
        abort_unless($article->status() === 'published', 404);

        return Inertia::render('news', [
            'article' => $article->detail(),
            'items' => NewsArticle::visible()->whereKeyNot($article->id)->latest('publish_at')->limit(3)->get()->map->summaryCard(),
        ]);
    }

    public function photo(NewsArticle $article, string $photo): StreamedResponse
    {
        abort_unless($article->status() === 'published' || request()->user()?->can('manage-news'), 404);
        $path = 'news/'.$photo;
        abort_unless(in_array($path, array_column($article->photos ?? [], 'path'), true) && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function create(): Response
    {
        return Inertia::render('admin/news/editor', ['article' => null]);
    }

    public function edit(NewsArticle $article): Response
    {
        return Inertia::render('admin/news/editor', ['article' => $article->detail()]);
    }

    public function store(SaveNewsRequest $request): RedirectResponse
    {
        $article = new NewsArticle;
        $article->slug = Str::slug(Str::limit($request->validated('title'), 80, '')).'-'.Str::lower(Str::random(10));

        return $this->save($request, $article);
    }

    public function update(SaveNewsRequest $request, NewsArticle $article): RedirectResponse
    {
        return $this->save($request, $article);
    }

    private function save(SaveNewsRequest $request, NewsArticle $article): RedirectResponse
    {
        $article->fill($request->safe()->except(['action', 'publish_at', 'photos']));
        $article->publish_at = match ($request->validated('action')) {
            'draft' => null,
            'schedule' => $request->validated('publish_at'),
            default => $article->status() === 'published' ? $article->publish_at : NewsArticle::localMinute(),
        };

        $previous = $article->photos ?? [];
        $photos = [];
        $newFiles = [];
        $disk = Storage::disk('local');
        try {
            foreach ($request->validated('photos', []) as $photo) {
                if (isset($photo['file'])) {
                    $path = $photo['file']->store('news', 'local');
                    abort_unless($path, 500);
                    $newFiles[] = $path;
                } else {
                    $path = $previous[$photo['source']]['path'];
                }
                $photos[] = ['path' => $path, 'alt' => $photo['alt'] ?? ''];
            }
            $article->photos = $photos;
            $article->saveOrFail();
        } catch (Throwable $exception) {
            $disk->delete($newFiles);
            throw $exception;
        }
        foreach (array_diff(array_column($previous, 'path'), array_column($photos, 'path')) as $removed) {
            if (str_starts_with($removed, 'news/')) {
                $disk->delete($removed);
            }
        }

        return to_route('admin.news.index')->with('success','Noticia guardada.');
    }
}
