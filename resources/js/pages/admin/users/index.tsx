import { Head, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    CircleOff,
    KeyRound,
    Save,
    UserPlus,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { Fragment, useMemo, useState } from 'react';
import {
    store,
    update,
} from '@/actions/App/Http/Controllers/Admin/UserManagementController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index } from '@/routes/admin/users';

type ManagedUser = {
    id: number;
    name: string;
    dni?: string | null;
    role: string;
    active: boolean;
    module_permissions: Record<string, boolean>;
    education_levels: string[] | null;
    primary_crew_id?: number | null;
    intake_department_id?: number | null;
};

type Option = { value: string; label: string };
type IdOption = { id: number; name: string; code?: string };
type ModuleOption = { key: string; label: string };

type FormData = {
    name: string;
    dni: string;
    promote_citizen: boolean;
    role: string;
    active: boolean;
    module_permissions: Record<string, boolean>;
    education_levels: string[] | null;
    primary_crew_id: string;
    intake_department_id: string;
};

type Props = {
    users: ManagedUser[];
    options: {
        roles: Option[];
        modules: ModuleOption[];
        crews: IdOption[];
        intakeDepartments: IdOption[];
    };
};

const emptyForm = (modules: ModuleOption[]): FormData => ({
    name: '',
    dni: '',
    promote_citizen: false,
    role: 'staff',
    active: true,
    education_levels: null,
    module_permissions: Object.fromEntries(
        modules.map((module) => [module.key, false]),
    ),
    primary_crew_id: '',
    intake_department_id: '',
});

function selectedModulePermissions(
    user: ManagedUser,
    modules: ModuleOption[],
): Record<string, boolean> {
    return Object.fromEntries(
        modules.map((module) => [
            module.key,
            isEnabledPermission(user.module_permissions[module.key]),
        ]),
    );
}

function isEnabledPermission(value: unknown): boolean {
    return value === true || value === 1 || value === '1' || value === 'true';
}

function moduleGroup(key: string) {
    if (/^(education|colonies|workshops)_/.test(key)) {
        return 0;
    }

    if (
        [
            'organization_management',
            'bulletins_management',
            'procurements_management',
            'news_management',
        ].includes(key)
    ) {
        return 1;
    }

    return key === 'user_management' ? 3 : 2;
}
const roleModules: Record<string, string[]> = {
    admin: [
        'complaints_management',
        'intake_management',
        'route_planning',
        'intake_configuration',
        'intake_department',
        'inventory_management',
        'inventory_movements',
    ],
    operator: [
        'complaints_management',
        'intake_management',
        'inventory_movements',
    ],
    crew: ['crew_work', 'route_planning', 'inventory_movements'],
    warehouse_manager: ['inventory_movements'],
    intake_department: ['intake_department'],
};
function inherits(
    role: string,
    key: string,
    permissions: Record<string, boolean>,
) {
    if (role === 'superadmin' || roleModules[role]?.includes(key)) {
        return true;
    }

    if (key === 'colonies_attendance') {
        return !!(
            permissions.colonies_management ||
            permissions.colonies_teacher ||
            permissions.colonies_evita ||
            permissions.colonies_campo
        );
    }

    if (['crew_work', 'complaint_operations'].includes(key)) {
        return (
            ['admin', 'operator', 'crew'].includes(role) ||
            !!permissions.complaints_management ||
            (!permissions[key] &&
                !!permissions[
                    key === 'crew_work' ? 'complaint_operations' : 'crew_work'
                ])
        );
    }

    return false;
}
const educationLevels: Record<string, string> = {
    inicial: 'Inicial',
    primario: 'Primario',
    secundario: 'Secundario',
};

function EducationLevelPicker({
    value,
    onChange,
    error,
}: {
    value: string[] | null;
    onChange: (levels: string[] | null) => void;
    error?: string;
}) {
    return (
        <fieldset className="grid gap-2 rounded-xl border bg-muted/40 p-3">
            <legend className="px-1 text-sm font-semibold">
                Niveles de Educación
            </legend>
            <label className="flex min-h-10 items-center gap-2 text-sm font-semibold">
                <input
                    className="size-5 shrink-0"
                    type="checkbox"
                    checked={value === null}
                    onChange={(e) => onChange(e.target.checked ? null : [])}
                />
                Todos los niveles
            </label>
            {value !== null && (
                <div className="grid gap-1 sm:grid-cols-3">
                    {Object.entries(educationLevels).map(([level, label]) => (
                        <label
                            key={level}
                            className="flex min-h-10 items-center gap-2 rounded-lg border bg-card px-2 text-sm"
                        >
                            <input
                                className="size-4 shrink-0"
                                type="checkbox"
                                checked={value.includes(level)}
                                onChange={(e) =>
                                    onChange(
                                        e.target.checked
                                            ? [...value, level]
                                            : value.filter(
                                                  (item) => item !== level,
                                              ),
                                    )
                                }
                            />
                            {label}
                        </label>
                    ))}
                </div>
            )}
            {value?.length === 0 && (
                <p className="text-sm text-destructive">
                    Seleccioná al menos un nivel.
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            <p className="text-xs text-muted-foreground">
                Las fichas sin nivel asignado solo aparecen con acceso a todos
                los niveles.
            </p>
        </fieldset>
    );
}

export default function UserManagementIndex({ users, options }: Props) {
    const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
    const initialData = useMemo(
        () => emptyForm(options.modules),
        [options.modules],
    );
    const form = useForm<FormData>(initialData);
    const roleLabel = (role: string) =>
        options.roles.find((option) => option.value === role)?.label ?? role;
    const isEditing = selectedUser !== null;

    const [search, setSearch] = useState('');
    const normalizedSearch = search
        .trim()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
    const visibleUsers = users.filter(
        (user) =>
            user.name
                .normalize('NFD')
                .replace(/\p{Diacritic}/gu, '')
                .toLowerCase()
                .includes(normalizedSearch) ||
            (/^[0-9. -]+$/.test(normalizedSearch) &&
                user.dni?.includes(normalizedSearch.replace(/\D/g, ''))),
    );
    function selectUser(user: ManagedUser) {
        document
            .getElementById('user-editor')
            ?.scrollIntoView({ block: 'start' });
        setSelectedUser(user);
        form.clearErrors();
        form.setData({
            name: user.name,
            dni: user.dni ?? '',
            promote_citizen: false,
            role: user.role,
            active: user.active,
            education_levels: user.education_levels,
            module_permissions: selectedModulePermissions(
                user,
                options.modules,
            ),
            primary_crew_id: user.primary_crew_id
                ? String(user.primary_crew_id)
                : '',
            intake_department_id: user.intake_department_id
                ? String(user.intake_department_id)
                : '',
        });
    }

    function resetForm() {
        setSelectedUser(null);
        form.clearErrors();
        form.setData(initialData);
    }

    function submit(event: FormEvent) {
        event.preventDefault();

        if (
            form.data.module_permissions.education_management &&
            form.data.role !== 'superadmin' &&
            form.data.education_levels?.length === 0
        ) {
            form.setError('education_levels', 'Seleccioná al menos un nivel.');

            return;
        }

        form.transform((data) => ({
            ...data,
            education_levels:
                data.role === 'superadmin' ||
                data.education_levels?.length === 0
                    ? null
                    : data.education_levels,
        }));

        if (selectedUser) {
            form.patch(update.url(selectedUser.id), {
                preserveScroll: true,
                onSuccess: resetForm,
            });

            return;
        }

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: resetForm,
        });
    }

    function togglePermission(key: string) {
        form.setData('module_permissions', {
            ...form.data.module_permissions,
            [key]: !form.data.module_permissions[key],
        });
    }

    return (
        <>
            <Head title="Personal municipal" />
            <div className="grid items-start gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_420px]">
                <main className="grid min-w-0 gap-4">
                    <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">
                                Administración del sistema
                            </p>
                            <h1 className="text-2xl font-semibold tracking-normal">
                                Personal municipal
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                {users.length} cuentas internas
                            </p>
                        </div>
                        <Button
                            type="button"
                            className="min-h-11"
                            onClick={() => {
                                resetForm();
                                document
                                    .getElementById('user-editor')
                                    ?.scrollIntoView({ block: 'start' });
                            }}
                        >
                            <UserPlus className="size-4" /> Nuevo acceso
                        </Button>
                    </header>

                    <section className="overflow-hidden rounded-lg border bg-card">
                        <div className="border-b p-3">
                            <Input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Buscar personal por nombre o DNI"
                                aria-label="Buscar usuarios"
                            />
                        </div>
                        {!visibleUsers.length && (
                            <p className="p-4 text-sm">
                                No se encontraron usuarios.
                            </p>
                        )}
                        {visibleUsers.map((user) => (
                            <button
                                key={user.id}
                                type="button"
                                onClick={() => selectUser(user)}
                                className={`grid w-full gap-2 border-b p-4 text-left transition hover:bg-muted/50 ${
                                    selectedUser?.id === user.id
                                        ? 'bg-muted/70'
                                        : ''
                                }`}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <h2 className="font-semibold">
                                            {user.name}
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            {user.dni
                                                ? 'DNI ' + user.dni
                                                : 'Falta DNI para ingresar con Mi Catamarca'}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Badge variant="secondary">
                                            {roleLabel(user.role)}
                                        </Badge>
                                        <Badge
                                            variant={
                                                user.active
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                        >
                                            {user.active
                                                ? 'Activo'
                                                : 'Inactivo'}
                                        </Badge>
                                    </div>
                                </div>
                                {user.module_permissions.education_management &&
                                    user.education_levels !== null &&
                                    user.role !== 'superadmin' && (
                                        <p className="text-xs font-semibold text-primary">
                                            Educación ·{' '}
                                            {user.education_levels
                                                .map(
                                                    (level) =>
                                                        educationLevels[level],
                                                )
                                                .join(', ')}
                                        </p>
                                    )}
                                <div className="flex flex-wrap gap-1.5">
                                    {user.role === 'superadmin' ? (
                                        <span className="text-xs text-muted-foreground">
                                            Todos los módulos
                                        </span>
                                    ) : (
                                        options.modules
                                            .filter(
                                                (module) =>
                                                    inherits(
                                                        user.role,
                                                        module.key,
                                                        user.module_permissions,
                                                    ) ||
                                                    user.module_permissions[
                                                        module.key
                                                    ],
                                            )
                                            .map((module) => (
                                                <span
                                                    key={module.key}
                                                    className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground"
                                                >
                                                    {module.label}
                                                </span>
                                            ))
                                    )}
                                </div>
                            </button>
                        ))}
                    </section>
                </main>

                <aside
                    id="user-editor"
                    className="scroll-mt-16 rounded-xl border bg-card p-4"
                >
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">
                                {isEditing
                                    ? 'Editar acceso municipal'
                                    : 'Nuevo acceso municipal'}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                El ingreso se realiza con el DNI verificado por
                                Mi Catamarca.
                            </p>
                        </div>
                        {isEditing && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={resetForm}
                            >
                                Cancelar edición
                            </Button>
                        )}
                    </div>

                    <form onSubmit={submit} className="grid gap-4">
                        <Field
                            label="Nombre y apellido"
                            error={form.errors.name}
                        >
                            <Input
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                required
                            />
                        </Field>
                        <Field label="DNI" error={form.errors.dni}>
                            <Input
                                className="h-11"
                                inputMode="numeric"
                                autoComplete="off"
                                required={!isEditing || !!selectedUser?.dni}
                                minLength={7}
                                maxLength={8}
                                value={form.data.dni}
                                onChange={(event) => {
                                    form.clearErrors('dni', 'promote_citizen');
                                    form.setData({
                                        ...form.data,
                                        dni: event.target.value
                                            .replace(/\D+/g, '')
                                            .slice(0, 8),
                                        promote_citizen: false,
                                    });
                                }}
                                placeholder="Solo números"
                            />
                        </Field>
                        {form.errors.promote_citizen && (
                            <label className="flex items-start gap-2 rounded-lg border bg-muted p-3 text-sm">
                                <input
                                    type="checkbox"
                                    required
                                    checked={form.data.promote_citizen}
                                    onChange={(e) =>
                                        form.setData(
                                            'promote_citizen',
                                            e.target.checked,
                                        )
                                    }
                                    className="mt-1 size-4 shrink-0"
                                />
                                {form.errors.promote_citizen}
                            </label>
                        )}
                        <details
                            key={selectedUser?.id ?? 'new'}
                            open={isEditing || undefined}
                            className="min-w-0 rounded-xl border p-3 sm:p-4"
                        >
                            <summary className="cursor-pointer font-semibold">
                                {isEditing
                                    ? 'Rol y permisos'
                                    : 'Asignar rol y módulos (opcional)'}
                            </summary>
                            <div className="mt-4 grid gap-4">
                                <Field label="Rol" error={form.errors.role}>
                                    <select
                                        className="input"
                                        value={form.data.role}
                                        onChange={(event) => {
                                            const role = event.target.value;
                                            form.setData({
                                                ...form.data,
                                                role,
                                                module_permissions:
                                                    role === 'colony_instructor'
                                                        ? {
                                                              ...form.data
                                                                  .module_permissions,
                                                              colonies_teacher: true,
                                                          }
                                                        : form.data
                                                              .module_permissions,
                                            });
                                        }}
                                    >
                                        {options.roles.map((role) => (
                                            <option
                                                key={role.value}
                                                value={role.value}
                                            >
                                                {role.label}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field
                                        label="Cuadrilla principal"
                                        error={form.errors.primary_crew_id}
                                    >
                                        <select
                                            className="input"
                                            value={form.data.primary_crew_id}
                                            onChange={(event) =>
                                                form.setData(
                                                    'primary_crew_id',
                                                    event.target.value,
                                                )
                                            }
                                        >
                                            <option value="">
                                                Sin cuadrilla
                                            </option>
                                            {options.crews.map((crew) => (
                                                <option
                                                    key={crew.id}
                                                    value={crew.id}
                                                >
                                                    {crew.code
                                                        ? `${crew.code} · ${crew.name}`
                                                        : crew.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field
                                        label="Área de derivación"
                                        error={form.errors.intake_department_id}
                                    >
                                        <select
                                            className="input"
                                            value={
                                                form.data.intake_department_id
                                            }
                                            onChange={(event) =>
                                                form.setData(
                                                    'intake_department_id',
                                                    event.target.value,
                                                )
                                            }
                                        >
                                            <option value="">Sin área</option>
                                            {options.intakeDepartments.map(
                                                (department) => (
                                                    <option
                                                        key={department.id}
                                                        value={department.id}
                                                    >
                                                        {department.name}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    </Field>
                                </div>

                                <label className="flex items-center gap-2 rounded-md border p-3 text-sm font-medium">
                                    <input
                                        type="checkbox"
                                        checked={form.data.active}
                                        onChange={(event) =>
                                            form.setData(
                                                'active',
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    Acceso activo
                                </label>
                                {form.errors.active && (
                                    <p className="text-sm text-destructive">
                                        {form.errors.active}
                                    </p>
                                )}

                                <section className="grid gap-2">
                                    <div className="flex items-center gap-2">
                                        <KeyRound className="size-4 text-muted-foreground" />
                                        <h3 className="text-sm font-semibold">
                                            Permisos por módulo
                                        </h3>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        Los cambios se aplican al guardar. Para
                                        habilitar únicamente los módulos
                                        elegidos, usá el rol Personal por
                                        módulos.
                                    </p>
                                    {[
                                        'Servicios municipales',
                                        'Gobierno abierto',
                                        'Operaciones',
                                        'Administración',
                                    ].map((group, i) => (
                                        <fieldset
                                            key={group}
                                            className="grid gap-1.5"
                                        >
                                            <legend className="mb-2 pt-2 text-xs font-semibold text-muted-foreground">
                                                {group}
                                            </legend>
                                            {options.modules
                                                .filter(
                                                    ({ key }) =>
                                                        moduleGroup(key) === i,
                                                )
                                                .map(({ key, label }) => {
                                                    const inherited = inherits(
                                                        form.data.role,
                                                        key,
                                                        form.data
                                                            .module_permissions,
                                                    );
                                                    const enabled =
                                                        inherited ||
                                                        form.data
                                                            .module_permissions[
                                                            key
                                                        ];

                                                    return (
                                                        <Fragment key={key}>
                                                            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm font-medium has-checked:border-teal-600/50 has-checked:bg-teal-500/5 has-disabled:cursor-default">
                                                                <span>
                                                                    {label}
                                                                    {inherited && (
                                                                        <small className="block text-muted-foreground">
                                                                            Incluido
                                                                            por
                                                                            rol
                                                                            o
                                                                            módulo
                                                                        </small>
                                                                    )}
                                                                </span>
                                                                <input
                                                                    type="checkbox"
                                                                    role="switch"
                                                                    aria-label={
                                                                        label
                                                                    }
                                                                    disabled={
                                                                        inherited ||
                                                                        form.processing
                                                                    }
                                                                    checked={
                                                                        enabled
                                                                    }
                                                                    onChange={() =>
                                                                        togglePermission(
                                                                            key,
                                                                        )
                                                                    }
                                                                    className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-400 p-0.5 transition-colors before:block before:size-5 before:rounded-full before:bg-white before:shadow-sm before:transition-transform checked:bg-teal-700 checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-default disabled:opacity-60"
                                                                />
                                                            </label>
                                                            {key ===
                                                                'education_management' &&
                                                                enabled &&
                                                                form.data
                                                                    .role !==
                                                                    'superadmin' && (
                                                                    <EducationLevelPicker
                                                                        value={
                                                                            form
                                                                                .data
                                                                                .education_levels
                                                                        }
                                                                        onChange={(
                                                                            levels,
                                                                        ) =>
                                                                            form.setData(
                                                                                'education_levels',
                                                                                levels,
                                                                            )
                                                                        }
                                                                        error={
                                                                            form
                                                                                .errors
                                                                                .education_levels
                                                                        }
                                                                    />
                                                                )}
                                                        </Fragment>
                                                    );
                                                })}
                                        </fieldset>
                                    ))}
                                </section>
                            </div>
                        </details>
                        {!isEditing && (
                            <p className="text-sm text-muted-foreground">
                                Los módulos se pueden asignar ahora o después de
                                crear el acceso.
                            </p>
                        )}
                        <Button disabled={form.processing} className="min-h-11">
                            {isEditing ? (
                                <Save className="size-4" />
                            ) : (
                                <CheckCircle2 className="size-4" />
                            )}
                            {isEditing ? 'Guardar cambios' : 'Crear acceso'}
                        </Button>
                        {Object.keys(form.errors).length > 0 && (
                            <p className="flex items-center gap-2 text-sm text-red-600">
                                <CircleOff className="size-4" />
                                Revisá los campos marcados.
                            </p>
                        )}
                    </form>
                </aside>
            </div>
        </>
    );
}

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="grid gap-1.5 text-sm font-medium">
            {label}
            {children}
            {error && <span className="text-xs text-red-600">{error}</span>}
        </label>
    );
}

UserManagementIndex.layout = {
    breadcrumbs: [{ title: 'Personal municipal', href: index() }],
};
