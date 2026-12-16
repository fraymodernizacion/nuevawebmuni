<?php

use App\Models\NewsArticle;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('the archive retains the original three articles without featuring examples on the home page', function () {
    $this->travelTo(now()->setDate(2026, 12, 15));
    $this->get(route('home'))->assertInertia(fn ($page) => $page->has('news', 0));
    $this->get(route('news.index'))->assertInertia(fn ($page) => $page->component('news')->has('items', 3)->where('items.0.slug', 'mejoras-puntos-historicos'));
    $this->get(route('news.show', 'agenda-actividades'))->assertInertia(fn ($page) => $page->where('article.category', 'Comunidad')->where('article.photos.0.src', '/assets/optimized/fme-05.jpg'));
});

test('only active municipal editors may manage news', function (string $role, bool $active, bool $permission) {
    $user = User::factory()->create(['role' => $role, 'active' => $active, 'module_permissions' => ['news_management' => $permission, 'bulletins_management' => true]]);
    $this->actingAs($user)->get(route('admin.news.index'))->assertForbidden();
    $this->get(route('admin.news.create'))->assertForbidden();
    $this->get(route('admin.news.edit', 1))->assertForbidden();
    $this->post(route('admin.news.store'))->assertForbidden();
    $this->patch(route('admin.news.update', 1))->assertForbidden();
})->with([['staff', true, false], ['staff', false, true], ['citizen', true, true]]);

test('a draft needs only a title and publication requires valid content, accessible photos and a safe video', function () {
    $this->actingAs(User::factory()->superAdmin()->create());
    $this->get(route('admin.news.create'))->assertOk();
    $this->post(route('admin.news.store'), ['title' => 'En elaboración', 'action' => 'draft', 'featured' => false])->assertRedirect(route('admin.news.index'));
    $article = NewsArticle::whereTitle('En elaboración')->sole();
    $this->get(route('admin.news.edit', $article))->assertInertia(fn ($page) => $page->where('article.status', 'draft'));
    $this->patch(route('admin.news.update', $article), ['title' => 'En elaboración', 'action' => 'publish', 'featured' => false, 'video' => 'https://example.com/embed/abcdefghijk', 'photos' => [['source' => 0], ['file' => UploadedFile::fake()->create('fake.txt', 12, 'text/plain')]]])->assertSessionHasErrors(['summary', 'body', 'category', 'video', 'photos.0.source', 'photos.0.alt', 'photos.1.file']);
    $this->get(route('news.show', $article->slug))->assertNotFound();
});

test('a scheduled article protects its gallery and is automatically visible at the local minute', function () {
    Storage::fake('local');
    $this->travelTo(now('America/Argentina/Buenos_Aires')->setDate(2026, 12, 15)->setTime(19, 59));
    $editor = User::factory()->create(['role' => 'staff', 'module_permissions' => ['news_management' => true]]);
    $visitor = User::factory()->create();
    $payload = ['title' => 'Nueva agenda', 'summary' => 'Resumen de actividades', 'body' => '## Próximas fechas', 'category' => 'Cultura', 'action' => 'schedule', 'featured' => true, 'video' => 'https://youtu.be/abcdefghijk'];
    $this->actingAs($editor)->post(route('admin.news.store'), [...$payload, 'publish_at' => '2026-12-15T18:00'])->assertSessionHasErrors('publish_at');
    $this->post(route('admin.news.store'), [...$payload, 'publish_at' => '2026-12-15T20:00', 'photos' => [
        ['file' => UploadedFile::fake()->create('uno.jpg', 12, 'image/jpeg'), 'alt' => 'Portada'],
        ['file' => UploadedFile::fake()->create('dos.png', 12, 'image/png'), 'alt' => 'Galería'],
    ]])->assertSessionHasNoErrors()->assertRedirect(route('admin.news.index'));
    $article = NewsArticle::whereTitle('Nueva agenda')->sole();
    $story = route('news.show', $article->slug);
    $photo = $article->summaryCard()['cover']['src'];
    $this->get($photo)->assertOk();
    $this->actingAs($visitor)->get($photo)->assertNotFound();
    $this->get($story)->assertNotFound();
    $this->get(route('home'))->assertInertia(fn ($page) => $page->has('news', 0));
    $this->travel(1)->minute();
    $this->get($photo)->assertOk();
    $this->get($story)->assertInertia(fn ($page) => $page->has('article.photos', 2)->where('article.title', 'Nueva agenda'));
    $this->get(route('home'))->assertInertia(fn ($page) => $page->where('news.0.title', 'Nueva agenda'));
    $payload['photos'] = [['source' => 1, 'alt' => 'Nueva portada'], ['source' => 0, 'alt' => 'Anterior']];
    $this->actingAs($editor)->patch(route('admin.news.update', $article), [...$payload, 'action' => 'publish'])->assertSessionHasNoErrors();
    $this->get($story)->assertInertia(fn ($page) => $page->where('article.cover.alt', 'Nueva portada'));
    $this->patch(route('admin.news.update', $article), [...$payload, 'action' => 'draft', 'photos' => [['source' => 0, 'alt' => 'Nueva portada']]])->assertSessionHasNoErrors();
    $this->actingAs($visitor)->get($story)->assertNotFound();
    $this->get($photo)->assertNotFound();
    $this->get($article->refresh()->summaryCard()['cover']['src'])->assertNotFound();
    expect(Storage::disk('local')->allFiles('news'))->toHaveCount(1);
});
