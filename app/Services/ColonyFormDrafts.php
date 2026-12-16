<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ColonyFormDrafts
{
    /** @return array{id: int, revision: int, payload: array<string, mixed>}|null */
    public function read(int $tutor, int $year, int $participant = 0): ?array
    {
        $draft = $this->owned($tutor, $year)->where('participant_id', $participant)->where('expires_at', '>', now())->first();
        if ($draft === null) {
            return null;
        }

        return [
            'id' => (int) $draft->id,
            'revision' => (int) $draft->revision,
            'payload' => json_decode(Crypt::decryptString($draft->payload), true, flags: JSON_THROW_ON_ERROR),
        ];
    }

    /** @return list<int> */
    public function participants(int $tutor, int $year): array
    {
        return array_values($this->owned($tutor, $year)->where('participant_id', '>', 0)->where('expires_at', '>', now())
            ->pluck('participant_id')->map(fn (mixed $id): int => (int) $id)->all());
    }

    /** @param array<string, mixed> $payload
     * @return array{id: int, revision: int}
     */
    public function save(int $tutor, int $year, int $participant, ?int $id, int $revision, array $payload): array
    {
        $json = json_encode($payload, JSON_THROW_ON_ERROR);
        if (strlen($json) > 128_000) {
            throw ValidationException::withMessages(['payload' => 'El borrador es demasiado extenso para guardarlo.']);
        }

        $expires = now()->addDays(14);
        $encrypted = Crypt::encryptString($json);

        return DB::transaction(function () use ($tutor, $year, $participant, $id, $revision, $expires, $encrypted): array {
            $scope = $this->owned($tutor, $year)->where('participant_id', $participant);
            if ($id === null) {
                (clone $scope)->where('expires_at', '<=', now())->delete();
                $inserted = DB::table('colony_form_drafts')->insertOrIgnore([
                    'tutor_id' => $tutor, 'year' => $year, 'participant_id' => $participant,
                    'payload' => $encrypted, 'expires_at' => $expires, 'revision' => 1,
                ]);
                if ($inserted === 1) {
                    return ['id' => (int) $scope->value('id'), 'revision' => 1];
                }
            } elseif ($scope->where('id', $id)->where('revision', $revision)->where('expires_at', '>', now())->update([
                'payload' => $encrypted, 'expires_at' => $expires, 'revision' => $revision + 1,
            ]) === 1) {
                return ['id' => $id, 'revision' => $revision + 1];
            }

            throw ValidationException::withMessages(['draft' => 'El borrador cambió o venció. Volvé a abrir la ficha para recuperar la última versión.']);
        }, attempts: 3);
    }

    public function forget(int $tutor, int $year, int $participant): void
    {
        $this->owned($tutor, $year)->where('participant_id', $participant)->delete();
    }

    public function prune(): void
    {
        DB::table('colony_form_drafts')->where('expires_at', '<=', now())->delete();
    }

    private function owned(int $tutor, int $year): Builder
    {
        return DB::table('colony_form_drafts')->where('tutor_id', $tutor)->where('year', $year);
    }
}
