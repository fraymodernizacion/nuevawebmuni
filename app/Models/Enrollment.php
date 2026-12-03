<?php

namespace App\Models;

use Database\Factories\EnrollmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * @property array<string, array<string, string|null>>|null $contact_profile
 */
class Enrollment extends Model
{
    /** @use HasFactory<EnrollmentFactory> */
    use HasFactory;

    public const array GRADES = [
        'inicial' => [3, 4, 5],
        'primario' => [1, 2, 3, 4, 5, 6],
        'secundario' => [1, 2, 3, 4, 5, 6, 7],
    ];

    public const array MODALITIES = [
        'MMO' => 'Maestro Mayor de Obras',
        'AGRO' => 'Técnico en Producción Agropecuaria',
    ];

    public const int CAPACITY = 25;

    protected $fillable = [
        'cycle', 'student_dni', 'student_name', 'guardian_dni', 'alternate_guardian_dni',
        'guardian_phone', 'contact_profile', 'level', 'grade', 'division', 'source', 'prior_reference', 'modality',
    ];

    protected $hidden = ['portal_form'];

    protected function casts(): array
    {
        return [
            'grade' => 'integer',
            'contact_profile' => 'encrypted:array',
            'portal_form' => 'encrypted:array',
            'contact_changes' => 'array',
            'contact_reviewed_at' => 'immutable_datetime',
            'submitted_at' => 'immutable_datetime',
            'modality_chosen_at' => 'immutable_datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Enrollment $enrollment): void {
            $enrollment->reference = (string) Str::uuid();
        });
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    /** @param Builder<self> $query */
    public function scopeForGuardian(Builder $query, string $dni): void
    {
        $query->where(fn (Builder $query) => $query->where('guardian_dni', $dni)->orWhere('alternate_guardian_dni', $dni));
    }

    /** @param Builder<self> $query */
    public function scopeRequiringAcademicReview(Builder $query): void
    {
        $query->where(function (Builder $review): void {
            $review->whereNull('level')->orWhereNull('grade')
                ->orWhere(fn (Builder $continuing) => $continuing->where('level', 'secundario')->where('grade', '>', 1)->whereNull('modality'));
        });
    }

    public function isFirstYear(): bool
    {
        return $this->level === 'secundario' && $this->grade === 1;
    }

    public function hasAcademicReview(): bool
    {
        return $this->level === null || $this->grade === null
            || ($this->level === 'secundario' && $this->grade > 1 && $this->modality === null);
    }

    public function course(): ?string
    {
        if ($this->grade === null) {
            return null;
        }

        $course = match ($this->level) {
            'inicial' => "Sala de {$this->grade} años",
            'primario' => "{$this->grade}.º grado · Primario",
            'secundario' => "{$this->grade}.º año · Secundario",
            default => null,
        };

        return $course !== null && filled($this->division) ? $course.' · División '.$this->division : $course;
    }

    /** @return array<string, mixed> */
    public function portalData(): array
    {
        return [
            'reference' => $this->reference,
            'studentName' => $this->student_name,
            'course' => $this->course(),
            'level' => $this->level,
            'grade' => $this->grade,
            'preRegistered' => $this->submitted_at !== null,
            'paymentUploaded' => $this->payment_path !== null,
            'firstYear' => $this->isFirstYear(),
            'academicReview' => $this->hasAcademicReview(),
            'modality' => self::MODALITIES[$this->modality] ?? null,
        ];
    }
}
