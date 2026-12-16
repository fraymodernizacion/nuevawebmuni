<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class Website
{
    public const array AREAS = ['website', 'rentas', 'juzgado', 'parque', 'sepelio'];

    /** @return array<string,array<string,mixed>> */
    public function definitions(): array
    {
        return File::json(database_path('seeders/website.json'));
    }

    public function canEdit(User $user, string $area): bool
    {
        return $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['website_management', $area.'_management']);
    }

    /** @return array<string,array<string,mixed>> */
    public function sections(?User $editor = null, ?string $page = null): array
    {
        $definitions = collect($this->definitions())->filter(function (array $section, string $key) use ($editor, $page): bool {
            if ($editor) {
                return $this->canEdit($editor, $section['area']);
            }

            return in_array($key, ['menu', 'footer', 'alerts'], true)
                || ($page === 'home' && ($section['area'] === 'website' || $key === 'park'))
                || (in_array($page, ['home', 'citizen.portal'], true) && ($key === 'contacts' || str_ends_with($key, 'Contact')))
                || $section['area'] === $page;
        });
        $saved = DB::table('website_sections')->whereIn('key', $definitions->keys())->get()->keyBy('key');

        return $definitions->map(function (array $section, string $key) use ($saved, $editor): array {
            $row = $saved->get($key);
            $items = $row?->items !== null ? json_decode($row->items, true, flags: JSON_THROW_ON_ERROR) : $section['items'];
            if (! $editor) {
                return array_values(array_filter($items, fn (array $item): bool => $item['visible']));
            }

            return [...$section, 'items' => $items, 'revision' => $row?->revision ?? 0, 'locked' => $key === 'actions' ? array_column($section['items'], 'id') : []];
        })->all();
    }
}
