<?php

namespace App\Models;

use Database\Factories\OfficialBulletinFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OfficialBulletin extends Model
{
    /** @use HasFactory<OfficialBulletinFactory> */
    use HasFactory;

    protected $fillable = ['number', 'issued_on', 'title', 'path', 'published'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['published' => 'boolean'];
    }
}
