<?php

namespace App\Models;

use Database\Factories\MunicipalAreaFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MunicipalArea extends Model
{
    /** @use HasFactory<MunicipalAreaFactory> */
    use HasFactory;

    protected $fillable = ['name', 'sort_order', 'people', 'photo', 'description', 'published'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['people' => 'array', 'featured' => 'boolean', 'published' => 'boolean'];
    }
}
