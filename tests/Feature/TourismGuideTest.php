<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

it('serves the guide and the imported catalog without a resident account', function () {
    $this->get(route('tourism.index'))->assertOk()->assertSee('Visitá Fray')->assertSee('turismo-assets');
    $this->getJson(route('tourism.section', 'places'))->assertOk()->assertJsonStructure(['places', 'revisionTimestamp']);
    $this->getJson(route('tourism.section', 'events'))->assertOk()->assertJsonCount(4, 'events');
    $this->getJson(route('tourism.section', 'audioguides'))->assertOk()->assertJsonCount(5, 'audioguides');
    $this->getJson(route('tourism.identity'))->assertOk()->assertJsonPath('admin', null);
    $this->get(route('tourism.admin'))->assertRedirect(route('login'));
    $this->postJson(route('tourism.save', 'places'), ['places' => [], 'baseRevision' => 0])->assertUnauthorized();
});

it('only allows municipal tourism editors to save and detects concurrent edits', function () {
    $editor = User::factory()->create(['module_permissions' => ['tourism_management' => true]]);
    $other = User::factory()->create(['module_permissions' => ['workshops_management' => true]]);
    $data = ['places' => [['id' => 'test-place', 'name' => 'Nuevo lugar']], 'baseRevision' => 0];
    $route = route('tourism.save', 'places');

    $this->actingAs($other)->get(route('tourism.admin'))->assertForbidden();
    $this->postJson($route, $data)->assertForbidden();

    $this->actingAs($editor)->get(route('tourism.admin'))->assertOk();
    $this->withHeader('X-Inertia', 'true')->get(route('tourism.admin'))
        ->assertConflict()->assertHeader('X-Inertia-Location', route('tourism.admin'));
    $this->flushHeaders();
    $this->getJson(route('tourism.identity'))->assertJsonPath('admin.name', $editor->name);
    $revision = $this->postJson($route, $data)->assertOk()->json('revisionTimestamp');
    $this->getJson(route('tourism.section', 'places'))->assertJsonPath('places.0.name', 'Nuevo lugar');
    $this->postJson($route, $data)->assertConflict();
    $this->postJson($route, ['places' => [], 'baseRevision' => $revision])->assertOk();
    $this->getJson(route('tourism.section', 'places'))->assertJsonCount(0, 'places');
});

it('serves uploaded images and rejects invalid payloads', function () {
    Storage::fake('local');
    $editor = User::factory()->create(['module_permissions' => ['tourism_management' => true]]);
    $valid = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/nKcAAAAASUVORK5CYII=';
    $this->actingAs($editor)->postJson(route('tourism.upload'), ['dataUrl' => 'data:image/png;base64,ZmFrZQ=='])->assertUnsupportedMediaType();
    $url = $this->postJson(route('tourism.upload'), ['dataUrl' => $valid])->assertCreated()->json('url');
    Storage::disk('local')->assertExists('turismo/uploads/'.basename($url));
    $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
});

it('records anonymous tourism usage and protects the statistics', function () {
    $this->postJson(route('tourism.visit'), ['type' => 'visit', 'device' => 'mobile'])->assertOk();
    $this->postJson(route('tourism.visit'), ['type' => 'place_view', 'device' => 'mobile', 'target' => 'plaza', 'label' => 'Plaza'])->assertOk();
    $this->getJson(route('tourism.statistics'))->assertUnauthorized();

    $editor = User::factory()->create(['module_permissions' => ['tourism_management' => true]]);
    $this->actingAs($editor)->getJson(route('tourism.statistics'))->assertOk()
        ->assertJsonPath('totalVisits', 1)->assertJsonPath('todayVisits', 1)
        ->assertJsonPath('topPlaces.0.label', 'Plaza');
    $this->postJson(route('tourism.reset-statistics'))->assertOk();
    $this->getJson(route('tourism.statistics'))->assertJsonPath('totalVisits', 0);
});

it('uses a distance estimate when Google routes are unavailable', function () {
    config(['services.tourism.routes_key' => '']);
    Http::preventStrayRequests();
    $data = ['origin' => ['lat' => -28.5, 'lng' => -65.7], 'destination' => ['lat' => -28.51, 'lng' => -65.71]];
    $this->postJson(route('tourism.estimate'), $data)->assertOk()
        ->assertJsonPath('estimate.source', 'topographical_model')->assertJsonStructure(['estimate' => ['formattedDistance', 'formattedWalking']]);
    $data['origin']['lat'] = -91;
    $this->postJson(route('tourism.estimate'), $data)->assertUnprocessable()->assertJsonValidationErrors('origin.lat');
});
