<?php

namespace App\Services;

use App\Models\Workshop;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class WorkshopCovers
{
    public const ICONS = [
        'Waves', 'Droplets', 'Dumbbell', 'Pencil', 'Gamepad2', 'Stars', 'Music', 'Star', 'Wind',
        'Basketball', 'Rugby', 'Volleyball', 'Soccer', 'Users', 'Swords', 'Disc', 'Brain', 'Smartphone',
        'Palette', 'Monitor', 'Scissors', 'CookingPot', 'Hammer', 'BookOpen', 'HeartPulse', 'Camera',
    ];

    public function import(Workshop $workshop, string $image, string $icon): bool
    {
        if ($workshop->icon !== null || $workshop->cover_hash !== null) {
            return false;
        }
        $workshop->icon = in_array($icon, self::ICONS, true) ? $icon : match ($image) {
            '/portada.jpg' => 'Waves',
            default => 'Star',
        };
        if ($image === '') {
            $workshop->save();

            return true;
        }
        if (in_array($image, ['/portada.jpg', '/acuagym.jpg'], true)) {
            $bytes = file_get_contents(public_path('assets/talleres'.$image));
        } elseif (preg_match('~^data:image/(?:jpeg|png|webp);base64,(.+)$~sD', $image, $parts)) {
            $bytes = base64_decode($parts[1], true);
        } else {
            throw new RuntimeException('Referencia de portada desconocida en '.$workshop->name);
        }
        if (! $bytes) {
            throw new RuntimeException('Portada ilegible en '.$workshop->name);
        }
        $this->replace($workshop, $bytes);

        return true;
    }

    public function update(Workshop $workshop, ?UploadedFile $file, bool $remove): void
    {
        if ($file) {
            $this->replace($workshop, $file->get());
        } elseif ($remove) {
            DB::table('workshop_covers')->where('workshop_id', $workshop->id)->delete();
            $workshop->cover_hash = null;
            $workshop->icon ??= 'Star';
            $workshop->save();
        }
    }

    private function replace(Workshop $workshop, string $bytes): void
    {
        $size = @getimagesizefromstring($bytes);
        if (! $size || ! in_array($size['mime'], ['image/jpeg', 'image/png', 'image/webp'], true) || max($size[0], $size[1]) > 6000 || strlen($bytes) > 2097152) {
            throw ValidationException::withMessages(['cover' => 'Usá una imagen JPG, PNG o WebP de hasta 2 MB y 6000 píxeles por lado.']);
        }
        DB::table('workshop_covers')->updateOrInsert(['workshop_id' => $workshop->id], [
            'mime' => $size['mime'],
            'content' => base64_encode($bytes),
        ]);
        $workshop->cover_hash = hash('sha256', $bytes);
        $workshop->save();
    }
}
