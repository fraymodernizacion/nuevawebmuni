<?php

namespace App\Models;

use App\Support\LocalDateTime;
use Database\Factories\NewsArticleFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NewsArticle extends Model
{
    /** @use HasFactory<NewsArticleFactory> */
    use HasFactory;

    protected $fillable = ['title', 'summary', 'body', 'author', 'category', 'video', 'featured', 'caption'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['photos' => 'array', 'featured' => 'boolean'];
    }

    public static function localMinute(): string
    {
        return now(LocalDateTime::TIMEZONE)->format('Y-m-d\TH:i');
    }

    /** @param Builder<NewsArticle> $query */
    public function scopeVisible(Builder $query): void
    {
        $query->where('publish_at', '<=', self::localMinute());
    }

    public function status(): string
    {
        if (! $this->publish_at) {
            return 'draft';
        }

        return $this->publish_at > self::localMinute() ? 'scheduled' : 'published';
    }

    /** @return array{src:string,alt:string} */
    private function image(int $index): array
    {
        $photo = $this->photos[$index];

        return [
            'src' => str_starts_with($photo['path'], '/assets/') ? $photo['path'] : route('news.photo', [$this->slug, basename($photo['path'])], absolute: false),
            'alt' => $photo['alt'] ?? '',
        ];
    }

    /** @return array<string,mixed> */
    public function summaryCard(): array
    {
        return [
            ...$this->only(['id', 'slug', 'title', 'category', 'summary', 'publish_at', 'featured']),
            'cover' => $this->photos ? $this->image(0) : null,
            'status' => $this->status(),
        ];
    }

    /** @return array<string,mixed> */
    public function detail(): array
    {
        return [
            ...$this->summaryCard(),
            ...$this->only(['body', 'author', 'video', 'caption']),
            'photos' => array_map(fn (int $i): array => $this->image($i), array_keys($this->photos ?? [])),
        ];
    }
}
