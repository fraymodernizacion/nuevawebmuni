<?php

namespace App\Models;

use Database\Factories\IntakeRequestTypeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** @property array<int, array<string, mixed>>|null $schema */
#[Fillable(['slug', 'name', 'category', 'description', 'icon', 'color', 'estimated_time', 'cost_information', 'requirements', 'schema', 'active'])]
class IntakeRequestType extends Model
{
    /** @use HasFactory<IntakeRequestTypeFactory> */
    use HasFactory;

    /** @return HasMany<IntakeRequest, $this> */
    public function requests(): HasMany
    {
        return $this->hasMany(IntakeRequest::class);
    }

    /** @return HasMany<IntakeRequestSubtype, $this> */
    public function subtypes(): HasMany
    {
        return $this->hasMany(IntakeRequestSubtype::class);
    }

    /** @return HasMany<IntakeRequestSubtype, $this> */
    public function publishedSubtypes(): HasMany
    {
        return $this->subtypes()->published();
    }

    /** @param Builder<IntakeRequestType> $query */
    public function scopeAvailableToPublic(Builder $query): void
    {
        $query->where('active', true)->where(fn (Builder $types) => $types
            ->whereDoesntHave('subtypes')
            ->orHas('publishedSubtypes'));
    }

    protected function casts(): array
    {
        return [
            'requirements' => 'array',
            'schema' => 'array',
            'active' => 'boolean',
        ];
    }
}
