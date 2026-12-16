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

    protected $fillable = ['user_id', 'participant_key', 'reference', 'data'];

    protected $hidden = ['legacy_key', 'user_id', 'participant_key', 'data'];

    protected function casts(): array
    {
        return ['data' => 'encrypted:array'];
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
