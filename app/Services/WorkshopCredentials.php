<?php

namespace App\Services;

use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkshopCredentials
{
    public function forParticipant(string $participantKey): string
    {
        return $this->codes(collect([$participantKey]))[$participantKey];
    }

    /**
     * @param  Collection<int,string>  $participants
     * @return Collection<string,string>
     */
    public function codes(Collection $participants): Collection
    {
        if ($participants->isEmpty()) {
            return collect();
        }

        $query = DB::table('workshop_credentials')->whereIn('participant_key', $participants);
        $references = $query->pluck('reference', 'participant_key');
        $missing = $participants->diff($references->keys());
        if ($missing->isNotEmpty()) {
            DB::table('workshop_credentials')->insertOrIgnore($missing->map(fn (string $key): array => [
                'participant_key' => $key,
                'reference' => (string) Str::uuid(),
            ])->values()->all());
            $references = $query->pluck('reference', 'participant_key');
        }

        $writer = new Writer(new ImageRenderer(new RendererStyle(480), new SvgImageBackEnd));

        return $references->map(fn (string $reference): string => 'data:image/svg+xml;base64,'.base64_encode($writer->writeString($reference)));
    }
}
