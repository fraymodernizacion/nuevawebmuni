<?php

namespace App\Models;

use App\Concerns\UsesColonyDatabase;
use App\Support\ColonyRegistrationData;
use Carbon\CarbonInterface;
use Database\Factories\ColonySeasonFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property CarbonInterface|null $registration_opens
 * @property CarbonInterface|null $registration_closes
 * @property CarbonInterface|null $starts_on
 * @property CarbonInterface|null $ends_on
 */
class ColonySeason extends Model
{
    /** @use HasFactory<ColonySeasonFactory> */
    use HasFactory;

    use UsesColonyDatabase;

    protected $fillable = ['year', 'enabled', 'registration_opens', 'registration_closes', 'starts_on', 'ends_on', 'evita_capacity', 'campo_capacity', 'locality_assignments', 'venue_options'];

    protected $attributes = ['enabled' => false, 'evita_capacity' => 0, 'campo_capacity' => 0];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'enabled' => 'boolean',
            'registration_opens' => 'date',
            'registration_closes' => 'date',
            'starts_on' => 'date',
            'ends_on' => 'date',
            'evita_capacity' => 'integer',
            'campo_capacity' => 'integer',
            'locality_assignments' => 'array', 'venue_options' => 'array',
        ];
    }

    public static function current(): self
    {
        return self::query()->firstOrNew(['year' => config('colonies.year')]);
    }

    public function isOpen(): bool
    {
        $today = Carbon::today(config('colonies.timezone'))->toDateString();

        return $this->enabled && $this->starts_on && $this->ends_on
            && $this->registration_opens
            && $today >= $this->registration_opens->toDateString()
            && ($this->registration_closes === null || $today <= $this->registration_closes->toDateString());
    }

    /** @return array<string, array{location:string,days:string}> */
    public function assignments(): array
    {
        $rules = $this->locality_assignments ?? [];
        foreach (config('colonies.localities') as $locality) {
            $rules[$locality] ??= ['location' => 'EVITA', 'days' => ColonyRegistrationData::assignedDays($locality, 'EVITA')];
        }

        return $rules;
    }

    /** @return array<string,string> */
    public function schedules(string $location): array
    {
        return collect($this->assignments())->where('location', $location)
            ->map(fn (array $rule): ?string => ColonyRegistrationData::dayLabel($rule['days']))->all();
    }

    public function capacity(string $location): int
    {
        return $location === 'EVITA' ? $this->evita_capacity : $this->campo_capacity;
    }

    public function includesAttendanceDate(string $date): bool
    {
        return $this->starts_on !== null && $this->ends_on !== null
            && $date >= $this->starts_on->toDateString()
            && $date <= $this->ends_on->toDateString();
    }
}
