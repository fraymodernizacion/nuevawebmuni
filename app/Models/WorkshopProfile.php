<?php

namespace App\Models;

use App\Support\LocalDateTime;
use Database\Factories\WorkshopProfileFactory;
use DateTimeImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WorkshopProfile extends Model
{
    /** @use HasFactory<WorkshopProfileFactory> */
    use HasFactory;

    protected $fillable = ['owner_key', 'participant_key', 'data', 'source'];

    protected $hidden = ['owner_key', 'participant_key', 'data'];

    protected function casts(): array
    {
        return ['data' => 'encrypted:array'];
    }

    public static function age(string $birth): int
    {
        $today = LocalDateTime::today();

        return $today->diff(new DateTimeImmutable($birth, $today->getTimezone()))->y;
    }
}
