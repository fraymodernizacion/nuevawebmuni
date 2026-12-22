<?php

namespace App\Models;

use Database\Factories\WorkshopRegistrationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkshopRegistration extends Model
{
    /** @use HasFactory<WorkshopRegistrationFactory> */
    use HasFactory;

    public const CURRENT_SEASON = 2027;

    public const IMPORTED_SEASON = 2026;

    protected $attributes = ['season' => self::CURRENT_SEASON];

    protected $fillable = ['user_id', 'responsible_key', 'participant_key', 'reference', 'data', 'season'];

    protected $hidden = ['legacy_key', 'user_id', 'responsible_key', 'participant_key', 'data'];

    protected function casts(): array
    {
        return ['data' => 'encrypted:array', 'season' => 'integer'];
    }

    /** @return BelongsTo<Workshop,$this> */
    public function workshop(): BelongsTo
    {
        return $this->belongsTo(Workshop::class);
    }

    public static function participantKey(string $dni): string
    {
        return hash_hmac('sha256', $dni, config('app.key'));
    }
}
