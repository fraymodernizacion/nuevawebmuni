<?php

namespace App\Models;

use App\Concerns\UsesColonyDatabase;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property array{family?: array<string, mixed>, child?: array{childName?: string, ...<string, mixed>}} $data
 */
class ColonyRegistration extends Model
{
    use HasFactory, UsesColonyDatabase;

    protected $fillable = ['year', 'location', 'child_key', 'guardian_key', 'reference', 'age', 'assigned_days', 'source', 'data'];

    protected $hidden = ['child_key', 'guardian_key', 'email_key', 'data'];

    protected function casts(): array
    {
        return ['year' => 'integer', 'age' => 'integer', 'data' => 'encrypted:array'];
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(ColonyAttendance::class);
    }
}
