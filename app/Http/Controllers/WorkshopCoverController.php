<?php

namespace App\Http\Controllers;

use App\Models\Workshop;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class WorkshopCoverController extends Controller
{
    public function __invoke(Workshop $workshop, string $hash): Response
    {
        abort_unless($workshop->cover_hash === $hash, 404);
        $cover = DB::table('workshop_covers')->where('workshop_id', $workshop->id)->firstOrFail();

        return response(base64_decode($cover->content), 200, [
            'Content-Type' => $cover->mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=86400, immutable',
        ]);
    }
}
