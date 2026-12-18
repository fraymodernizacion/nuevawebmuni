<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\EnrollmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * @property array<string, array<string, string|null>>|null $contact_profile
 * @property CarbonImmutable|null $contact_reviewed_at
 * @property CarbonImmutable|null $submitted_at
 * @property CarbonImmutable|null $modality_chosen_at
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

    public const string PAYMENT_APPROVED = 'approved';

    public const string PAYMENT_CORRECTION = 'correction_requested';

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

    /** @param Builder<self> $query
     * @param list<string>|null $levels */
    public function scopeWithinLevels(Builder $query, ?array $levels): void
    {
        if ($levels !== null) {
            $query->whereIn('level', $levels);
        }
    }

    /** @param Builder<self> $query */
    public function scopeForGuardian(Builder $query, string $dni): void
    {
        $query->where(fn (Builder $query) => $query->where('guardian_dni', $dni)->orWhere('alternate_guardian_dni', $dni));
    }

    /** @param Builder<self> $query */
    public function scopeMatchingRosterSearch(Builder $query, string $search): void
    {
        if (preg_match('/\A[0-9+().\s-]+\z/', $search)) {
            $digits = preg_replace('/\D/', '', $search);
            if ($digits !== '') {
                $phone = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(guardian_phone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', '')";
                $query->where(fn (Builder $matches) => $matches
                    ->where('student_dni', $digits)->orWhere('guardian_dni', $digits)->orWhere('alternate_guardian_dni', $digits)
                    ->orWhereRaw("{$phone} LIKE ?", ["%{$digits}%"]));

                return;
            }
        }

        $accents = ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n'];
        $normalizedName = 'student_name';
        foreach ($accents as $accent => $plain) {
            $uppercase = mb_strtoupper($accent);
            $normalizedName = "REPLACE(REPLACE({$normalizedName}, '{$accent}', '{$plain}'), '{$uppercase}', '{$plain}')";
        }

        $words = preg_split('/[^\p{L}\p{N}]+/u', strtr(mb_strtolower($search), $accents), flags: PREG_SPLIT_NO_EMPTY) ?: [];
        if ($words === []) {
            $query->whereRaw('1 = 0');

            return;
        }

        $query->where(function (Builder $matches) use ($search, $words, $normalizedName): void {
            $matches->where(function (Builder $byName) use ($words, $normalizedName): void {
                foreach ($words as $word) {
                    $byName->whereRaw("LOWER({$normalizedName}) LIKE ?", ["%{$word}%"]);
                }
            });

            if (preg_match('/\A[0-9a-z-]+\z/i', $search)) {
                $matches->orWhereLike('reference', "%{$search}%");
            }
        });
    }

    /** @param Builder<self> $query */
    public function scopeRequiringAcademicReview(Builder $query): void
    {
        $query->where(function (Builder $review): void {
            $review->whereNull('level')->orWhereNull('grade')
                ->orWhere(fn (Builder $continuing) => $continuing->where('level', 'secundario')->where('grade', '>', 1)->whereNull('modality'));
        });
    }

    /** @param Builder<self> $query */
    public function scopeRequiringPaymentReview(Builder $query): void
    {
        $query->whereNotNull('submitted_at')->whereNotNull('payment_path')->whereNull('payment_review_status');
    }

    /** @param Builder<self> $query */
    public function scopeMissingDocuments(Builder $query, bool $paymentOpen): void
    {
        $query->where(function (Builder $documents) use ($paymentOpen): void {
            $documents->whereNull('debt_path');
            if ($paymentOpen) {
                $documents->orWhere(fn (Builder $payment) => $payment->whereNotNull('submitted_at')->whereNull('payment_path'));
            }
        });
    }

    public function editVersion(): string
    {
        return hash('sha256', serialize($this->getRawOriginal()));
    }

    public function debtDocumentVersion(): ?string
    {
        return $this->debt_path === null ? null : hash('sha256', $this->debt_path);
    }

    public function paymentDocumentVersion(): ?string
    {
        return $this->payment_path === null ? null : hash('sha256', $this->payment_path);
    }

    public function isFirstYear(): bool
    {
        return $this->level === 'secundario' && $this->grade === 1;
    }

    public function awaitingFirstYearPlacement(): bool
    {
        return $this->isFirstYear() && $this->modality_chosen_at === null;
    }

    /** @param Builder<self> $query */
    public function scopeWithVisiblePlacement(Builder $query): void
    {
        $query->where(fn (Builder $visible) => $visible->where('level', '!=', 'secundario')
            ->orWhere('grade', '!=', 1)->orWhereNotNull('modality_chosen_at')
            ->orWhereNull('level')->orWhereNull('grade'));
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

        return $course !== null && ! $this->awaitingFirstYearPlacement() && filled($this->division) ? $course.' · División '.$this->division : $course;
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
            'hasDebtDocument' => $this->debt_path !== null,
            'debtReviewStatus' => $this->debt_review_status,
            'debtReviewReason' => $this->debt_review_reason,
            'paymentUploaded' => $this->payment_path !== null,
            'paymentReviewStatus' => $this->payment_review_status,
            'paymentReviewReason' => $this->payment_review_reason,
            'firstYear' => $this->isFirstYear(),
            'academicReview' => $this->hasAcademicReview(),
            'awaitingPlacement' => $this->awaitingFirstYearPlacement(),
            'modality' => $this->awaitingFirstYearPlacement() ? null : (self::MODALITIES[$this->modality] ?? null),
        ];
    }
}
