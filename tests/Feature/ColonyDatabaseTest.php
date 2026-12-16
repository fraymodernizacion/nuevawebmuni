<?php

use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Models\Enrollment;
use App\Models\Workshop;
use Illuminate\Support\Facades\DB;

test('production colonies share the main connection unless a separate database was configured', function (string $connection, string $url, ?string $expected) {
    $server = $_SERVER;
    try {
        $_SERVER['APP_ENV'] = 'production';
        $_SERVER['COLONIES_DB_CONNECTION'] = $connection;
        $_SERVER['COLONIES_DATABASE_URL'] = $url;
        $settings = require config_path('colonies.php');
    } finally {
        $_SERVER = $server;
    }

    expect($settings['connection'])->toBe($expected);

    if ($expected === null) {
        config(['colonies.connection' => $settings['connection']]);
        foreach ([new ColonySeason, new ColonyRegistration, new ColonyAttendance, new Enrollment, new Workshop] as $model) {
            expect($model->getConnection())->toBe(DB::connection())
                ->and(DB::connection()->getSchemaBuilder()->hasTable($model->getTable()))->toBeTrue();
        }
    }
})->with([
    'shared database' => ['', '', null],
    'dedicated database' => ['', 'postgresql://localhost/colonies', 'colonies_pgsql'],
    'explicit connection' => ['sqlite', 'postgresql://localhost/colonies', 'sqlite'],
]);
