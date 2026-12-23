import { Link, usePage } from '@inertiajs/react';
import {
    BarChart3,
    ClipboardList,
    Cog,
    Globe,
    Rss,
    FileText,
    Network,
    Newspaper,
    GraduationCap,
    Inbox,
    LayoutGrid,
    Package2,
    Palette,
    MapPin,
    RadioTower,
    ScanLine,
    Sun,
    Users,
    Wrench,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { index as bulletinsIndex } from '@/routes/admin/bulletins';
import { index as coloniesIndex, roster } from '@/routes/admin/colonies';
import { index as colonyScanner } from '@/routes/admin/colonies/scanner';
import {
    dashboard as complaintsDashboard,
    index as complaintsIndex,
} from '@/routes/admin/complaints';
import {
    configuration as intakeConfiguration,
    dashboard as intakeDashboard,
    index as intakeIndex,
} from '@/routes/admin/intake';
import { index as inventoryIndex } from '@/routes/admin/inventory';
import { index as newsIndex } from '@/routes/admin/news';
import { index as organizationIndex } from '@/routes/admin/organization';
import { index as procedureIndex } from '@/routes/admin/procedures';
import { index as procurementsIndex } from '@/routes/admin/procurements';
import { index as usersIndex } from '@/routes/admin/users';
import { index as siteIndex } from '@/routes/admin/website';
import { index as workshopsIndex } from '@/routes/admin/workshops';
import { index as workshopAttendance } from '@/routes/admin/workshops/scanner';
import { index as crewWorkIndex } from '@/routes/crew/work';
import { index as secretaryIndex } from '@/routes/education/secretary';
import { index as intakeDepartmentIndex } from '@/routes/intake/department';
import { admin as tourismAdmin } from '@/routes/tourism';
import type { NavItem } from '@/types';
import type { Auth } from '@/types/auth';

const mainNavItems: NavItem[] = [
    {
        title: 'Tablero',
        href: complaintsDashboard(),
        icon: LayoutGrid,
    },
    {
        title: 'Gestión de Reclamos',
        href: complaintsIndex(),
        icon: ClipboardList,
    },
    {
        title: 'Mesa de Entrada',
        href: intakeIndex(),
        icon: Inbox,
    },
    {
        title: 'Informe de Mesa',
        href: intakeDashboard(),
        icon: BarChart3,
    },
    {
        title: 'Config. derivaciones',
        href: intakeConfiguration(),
        icon: Cog,
    },
    {
        title: 'Inventario',
        href: inventoryIndex(),
        icon: Package2,
    },
    {
        title: 'Colonias de Verano',
        href: coloniesIndex(),
        icon: Sun,
    },
    { title: 'Fichas de Colonias', href: roster(), icon: Sun },
    {
        title: 'Escáner de Colonias',
        href: colonyScanner(),
        icon: ScanLine,
    },
    { title: 'Turismo', href: tourismAdmin(), icon: MapPin, fullPage: true },
    { title: 'Talleres Municipales', href: workshopsIndex(), icon: Palette },
    {
        title: 'Asistencia de Talleres',
        href: workshopAttendance(),
        icon: ScanLine,
    },
    {
        title: 'Secretaría Escolar',
        href: secretaryIndex(),
        icon: GraduationCap,
    },
    {
        title: 'Portal de Trámites',
        href: procedureIndex(),
        icon: Cog,
    },
    { title: 'Sitio web', href: siteIndex(), icon: Globe },
    { title: 'Noticias', href: newsIndex(), icon: Rss },
    { title: 'Organigrama', href: organizationIndex(), icon: Network },
    { title: 'Boletín Oficial', href: bulletinsIndex(), icon: Newspaper },
    {
        title: 'Contrataciones públicas',
        href: procurementsIndex(),
        icon: FileText,
    },
    {
        title: 'Usuarios',
        href: usersIndex(),
        icon: Users,
    },
    {
        title: 'Mis trabajos',
        href: crewWorkIndex(),
        icon: Wrench,
    },
    {
        title: 'Mis derivaciones',
        href: intakeDepartmentIndex(),
        icon: RadioTower,
    },
];

export function AppSidebar() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const canUseComplaintManagement =
        canUseModule(auth.user, 'complaints_management') ||
        auth.user?.role === 'admin' ||
        auth.user?.role === 'operator';
    const canViewCrewWork =
        canUseModule(auth.user, 'crew_work') ||
        canUseModule(auth.user, 'complaint_operations') ||
        canUseComplaintManagement ||
        auth.user?.role === 'crew';
    const canUseIntakeManagement =
        canUseModule(auth.user, 'intake_management') ||
        auth.user?.role === 'admin' ||
        auth.user?.role === 'operator';
    const canViewIntakeDerivations =
        canUseModule(auth.user, 'intake_department') ||
        auth.user?.role === 'intake_department' ||
        auth.user?.role === 'admin';
    const canConfigureIntakeDerivations =
        canUseModule(auth.user, 'intake_configuration') ||
        auth.user?.role === 'admin';
    const canManageInventory =
        canUseModule(auth.user, 'inventory_management') ||
        auth.user?.role === 'admin';
    const canManageUsers = canUseModule(auth.user, 'user_management');
    const visibleMainNavItems = mainNavItems.filter(
        (item) =>
            (item.title !== 'Tablero' ||
                (auth.user?.role !== 'colony_instructor' &&
                    auth.user?.role !== 'staff')) &&
            (item.title !== 'Gestión de Reclamos' ||
                canUseComplaintManagement) &&
            (item.title !== 'Mesa de Entrada' || canUseIntakeManagement) &&
            (item.title !== 'Informe de Mesa' || canUseIntakeManagement) &&
            (item.title !== 'Config. derivaciones' ||
                canConfigureIntakeDerivations) &&
            (item.title !== 'Inventario' || canManageInventory) &&
            (item.title !== 'Portal de Trámites' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'procedures_management')) ||
                auth.user?.role === 'admin' ||
                auth.user?.role === 'superadmin') &&
            (item.title !== 'Organigrama' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'organization_management'))) &&
            (item.title !== 'Boletín Oficial' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'bulletins_management'))) &&
            (item.title !== 'Contrataciones públicas' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'procurements_management'))) &&
            (item.title !== 'Sitio web' ||
                (auth.user?.role !== 'citizen' &&
                    ['website', 'rentas', 'parque', 'sepelio', 'juzgado'].some(
                        (area) => canUseModule(auth.user, area + '_management'),
                    ))) &&
            (item.title !== 'Noticias' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'news_management'))) &&
            (item.title !== 'Usuarios' || canManageUsers) &&
            (item.title !== 'Turismo' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'tourism_management'))) &&
            (item.title !== 'Talleres Municipales' ||
                (auth.user?.role !== 'citizen' &&
                    canUseModule(auth.user, 'workshops_management'))) &&
            (item.title !== 'Asistencia de Talleres' ||
                (auth.user?.role !== 'citizen' &&
                    ['workshops_attendance', 'workshops_management'].some(
                        (key) => canUseModule(auth.user, key),
                    ))) &&
            (item.title !== 'Secretaría Escolar' ||
                canUseModule(auth.user, 'education_management')) &&
            (item.title !== 'Colonias de Verano' ||
                canUseModule(auth.user, 'colonies_management')) &&
            (item.title !== 'Fichas de Colonias' ||
                [
                    'colonies_management',
                    'colonies_teacher',
                    'colonies_health',
                    'colonies_campo',
                    'colonies_evita',
                ].some((key) => canUseModule(auth.user, key)) ||
                (auth.user?.role === 'colony_instructor' &&
                    canUseModule(auth.user, 'colonies_attendance'))) &&
            (item.title !== 'Escáner de Colonias' ||
                (auth.user?.role !== 'citizen' &&
                    ([
                        'colonies_teacher',
                        'colonies_campo',
                        'colonies_evita',
                    ].some((key) => canUseModule(auth.user, key)) ||
                        canUseModule(auth.user, 'colonies_attendance') ||
                        canUseModule(auth.user, 'colonies_management')))) &&
            (item.title !== 'Mis trabajos' || canViewCrewWork) &&
            (item.title !== 'Mis derivaciones' || canViewIntakeDerivations),
    );

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={visibleMainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}

function canUseModule(
    user:
        | {
              role?: string | null;
              module_permissions?: Record<string, boolean> | null;
          }
        | null
        | undefined,
    permission: string,
) {
    return (
        user?.role === 'superadmin' ||
        user?.module_permissions?.[permission] === true
    );
}
