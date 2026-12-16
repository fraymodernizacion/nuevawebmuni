<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

test('web editors are restricted to their own sections', function () {
    $url = route('admin.website.index');
    $this->get($url)->assertRedirectToRoute('login');
    $this->actingAs(User::factory()->create(['role' => 'citizen', 'module_permissions' => ['website_management' => true]]))->get($url)->assertForbidden();
    $editor = User::factory()->create(['role' => 'staff', 'module_permissions' => ['rentas_management' => true]]);
    $this->actingAs($editor)->get($url)->assertInertia(fn (Assert $page) => $page->has('sections.taxes')->missing('sections.hero')->missing('sections.court'));
    $this->post(route('admin.website.save', 'hero'), [])->assertForbidden();
    $this->post(route('admin.website.save', 'taxes'), ['revision' => 0, 'items' => [['id' => 'tax-new', 'title' => 'Tasa de prueba', 'visible' => true, 'dates' => 'Fecha informada por Rentas']]])->assertSessionHasNoErrors();
    $this->get(route('rentas'))->assertInertia(fn (Assert $page) => $page->where('website.taxes.0.title', 'Tasa de prueba')->missing('website.court'));
});

test('every section accepts its initial municipal content without loss', function () {
    $this->actingAs(User::factory()->superAdmin()->create());
    $sections = $this->get(route('admin.website.index'))->inertiaProps('sections');
    expect($sections)->toHaveKeys(['actions', 'contacts', 'laws', 'court', 'plans', 'park', 'footer', 'menu']);
    foreach ($sections as $name => $section) {
        $this->post(route('admin.website.save', $name), ['revision' => 0, 'items' => json_encode($section['items'], JSON_THROW_ON_ERROR)])->assertSessionHasNoErrors()->assertRedirectToRoute('admin.website.index');
    }
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('website.hero.0.image', '/assets/optimized/slider1.jpg')->has('website.actions', 6)->missing('website.laws'));
    $this->get(route('sepelio'))->assertInertia(fn (Assert $page) => $page->component('sepelio')->has('website.plans', 6));
    $this->get(route('juzgado-faltas'))->assertInertia(fn (Assert $page) => $page->has('website.staff', 2));
});

test('order, visibility, versioning and unsafe link validation apply across pages', function () {
    $this->actingAs(User::factory()->superAdmin()->create());
    $url = route('admin.website.save', 'menu');
    $link = ['id' => 'new-first', 'title' => 'Noticias', 'url' => '/noticias', 'visible' => true];
    foreach (['javascript:alert(1)', '//another.test', '/\\another.test', 'data:text/html,x'] as $invalid) {
        $this->post($url, ['revision' => 0, 'items' => [[...$link, 'url' => $invalid]]])->assertSessionHasErrors('items.0.url');
    }
    $payload = ['revision' => 0, 'items' => [$link, [...$link, 'id' => 'hidden', 'title' => 'Oculto', 'visible' => false], [...$link, 'id' => 'second', 'title' => 'Segundo']]];
    $this->post($url, $payload)->assertSessionHasNoErrors();
    $this->post($url, $payload)->assertSessionHasErrors('revision');
    foreach (['home', 'rentas', 'boletin', 'news.index', 'cabinet', 'procurements.index'] as $route) {
        $this->get(route($route))->assertInertia(fn (Assert $page) => $page->has('website.menu', 2)->where('website.menu.1.title', 'Segundo'));
    }
    $this->post(route('admin.website.save', 'actions'), ['revision' => 0, 'items' => []])->assertSessionHasErrors('items');
});

test('banner images belong to their section and are removed on replacement', function () {
    Storage::fake('local');
    $this->actingAs(User::factory()->superAdmin()->create());
    $url = route('admin.website.save', 'banners');
    $payload = ['revision' => 0, 'items' => [['id' => 'banner-one', 'title' => 'Agenda municipal', 'visible' => true, 'image' => 'https://invalid.example/photo']]];
    $this->post($url, [...$payload, 'photos' => ['banner-one' => UploadedFile::fake()->create('file.pdf', 10, 'application/pdf')]])->assertSessionHasErrors('photos.banner-one');
    $this->post($url, [...$payload, 'photos' => ['banner-one' => UploadedFile::fake()->image('foto.jpg')]])->assertSessionHasNoErrors();
    $image = $this->get(route('home'))->inertiaProps('website.banners.0.image');
    expect($image)->toStartWith('/sitio/imagenes/banners/');
    $this->get($image)->assertOk();
    $this->post($url, ['revision' => 1, 'items' => []])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing('website/'.basename($image));
    $this->get($image)->assertNotFound();
});

test('the municipal directory and archives share the public navigation and notices', function (string $route, string $component, string $collection) {
    $this->get(route($route))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component($component)->has($collection)->has('website.menu')->has('website.footer')->has('website.alerts')->missing('website.hero'));
})->with([
    ['cabinet', 'cabinet', 'areas'],
    ['boletin', 'boletin', 'bulletins'],
    ['procurements.index', 'procurements', 'items'],
]);
