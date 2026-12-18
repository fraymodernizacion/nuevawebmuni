<?php

namespace App\Models;

use Database\Factories\WorkshopFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Workshop extends Model
{
    /** @use HasFactory<WorkshopFactory> */
    use HasFactory;

    protected $hidden = ['legacy_id'];

    protected $attributes = ['forced_full' => false, 'visible' => true];

    protected $fillable = ['name', 'description', 'venue', 'instructor', 'schedule', 'min_age', 'max_age', 'capacity', 'open', 'forced_full', 'icon', 'visible'];

    protected function casts(): array
    {
        return ['open' => 'boolean', 'visible' => 'boolean', 'forced_full' => 'boolean', 'min_age' => 'integer', 'max_age' => 'integer', 'capacity' => 'integer'];
    }

    /** @return HasMany<WorkshopRegistration,$this> */
    public function registrations(): HasMany
    {
        return $this->history()->where('season', WorkshopRegistration::CURRENT_SEASON)->whereNotNull('participant_key');
    }

    /** @return HasMany<WorkshopRegistration,$this> */
    public function history(): HasMany
    {
        return $this->hasMany(WorkshopRegistration::class);
    }

    public static function hasVacancies(): bool
    {
        return self::query()->select(['id', 'capacity'])->where('visible', true)->where('open', true)->where('forced_full', false)->withCount('registrations')->get()
            ->contains(fn (self $workshop): bool => $workshop->capacity === null || $workshop->registrations_count < $workshop->capacity);
    }
}
