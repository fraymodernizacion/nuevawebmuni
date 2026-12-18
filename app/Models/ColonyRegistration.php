<?php

namespace App\Models;

use App\Concerns\UsesColonyDatabase;
use Database\Factories\ColonyRegistrationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property array{family?: array<string, mixed>, child?: array{childName?: string, ...<string, mixed>}} $data
 */
class ColonyRegistration extends Model
{
    /** @use HasFactory<ColonyRegistrationFactory> */
    use HasFactory;

    use UsesColonyDatabase;

    protected $fillable = ['year', 'location', 'child_key', 'guardian_key', 'reference', 'age', 'assigned_days', 'source', 'data', 'status', 'team', 'teacher_id'];

    protected $hidden = ['child_key', 'guardian_key', 'email_key', 'data'];

    protected function casts(): array
    {
        return ['year' => 'integer', 'age' => 'integer', 'data' => 'encrypted:array'];
    }

    /** @return HasMany<ColonyAttendance, $this> */
    public function attendances(): HasMany
    {
        return $this->hasMany(ColonyAttendance::class);
    }

    public function attendanceQr(): string
    {
        return "COLONIAS:{$this->year}:{$this->id}:{$this->reference}";
    }

    public function recordAttendanceOn(string $date, int $userId): void
    {
        $this->attendances()->upsert(
            [['attended_on' => $date, 'recorded_by' => $userId, 'location' => $this->location]],
            ['colony_registration_id', 'attended_on'],
            ['updated_at'],
        );
    }
}
