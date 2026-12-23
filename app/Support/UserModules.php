<?php

namespace App\Support;

class UserModules
{
    /**
     * @return array<string, string>
     */
    public static function labels(): array
    {
        return [
            'complaints_management' => 'Gestión de reclamos',
            'complaint_operations' => 'Operativa de reclamos',
            'crew_work' => 'Mis trabajos',
            'procedures_management' => 'Portal de Trámites',
            'intake_management' => 'Mesa de entrada',
            'intake_configuration' => 'Configuración de derivaciones',
            'intake_department' => 'Mis derivaciones',
            'inventory_management' => 'Inventario',
            'inventory_movements' => 'Movimientos de inventario',
            'route_planning' => 'Planificación de recorridos',
            'colonies_management' => 'Colonias de verano',
            'colonies_teacher' => 'Colonias — Profesor · fichas y escáner de ambas sedes',
            'colonies_evita' => 'Colonias — Coordinación de Evita',
            'colonies_campo' => 'Colonias — Coordinación de Club de Campo',
            'colonies_health' => 'Colonias — Salud y emergencias',
            'colonies_attendance' => 'Colonias — Escáner de asistencia',
            'workshops_management' => 'Talleres Municipales',
            'tourism_management' => 'Turismo — Edición de la guía',
            'workshops_attendance' => 'Talleres Municipales — Asistencia',
            'education_management' => 'Escuela Municipal — Secretaría',
            'organization_management' => 'Organigrama municipal',
            'bulletins_management' => 'Boletín Oficial',
            'procurements_management' => 'Contrataciones públicas',
            'website_management' => 'Sitio web completo',
            'rentas_management' => 'Web · Rentas y vencimientos',
            'juzgado_management' => 'Web · Juzgado de Faltas',
            'parque_management' => 'Web · Parque Botánico',
            'sepelio_management' => 'Web · Sepelio San José',
            'news_management' => 'Noticias',
            'user_management' => 'Gestión de usuarios',
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function keys(): array
    {
        return array_keys(self::labels());
    }

    /**
     * @param  array<string, mixed>|null  $permissions
     * @return array<string, bool>
     */
    public static function normalize(?array $permissions): array
    {
        return collect(self::keys())
            ->mapWithKeys(fn (string $key): array => [$key => self::enabled($permissions[$key] ?? false)])
            ->all();
    }

    private static function enabled(mixed $value): bool
    {
        return filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }
}
