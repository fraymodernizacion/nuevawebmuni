import {
    Waves,
    Droplets,
    Dumbbell,
    Pencil,
    Gamepad2,
    Stars,
    Music,
    Star,
    Wind,
    Users,
    Swords,
    Disc,
    Brain,
    Smartphone,
    Palette,
    Monitor,
    Scissors,
    CookingPot,
    Hammer,
    BookOpen,
    HeartPulse,
    Camera,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import type { Workshop } from '@/pages/workshops/types';
import { cover } from '@/routes/workshops';
import { Basketball, Rugby, Soccer, Volleyball } from './sports-icons';

const icons = {
    Waves,
    Droplets,
    Dumbbell,
    Pencil,
    Gamepad2,
    Stars,
    Music,
    Star,
    Wind,
    Basketball,
    Rugby,
    Volleyball,
    Soccer,
    Users,
    Swords,
    Disc,
    Brain,
    Smartphone,
    Palette,
    Monitor,
    Scissors,
    CookingPot,
    Hammer,
    BookOpen,
    HeartPulse,
    Camera,
};
type IconName = keyof typeof icons;
const labels: Record<IconName, string> = {
    Waves: 'Natación',
    Droplets: 'Agua',
    Dumbbell: 'Gimnasia',
    Pencil: 'Dibujo',
    Gamepad2: 'Videojuegos',
    Stars: 'Astrología',
    Music: 'Música y danza',
    Star: 'Estrella',
    Wind: 'Movimiento',
    Basketball: 'Básquet',
    Rugby: 'Rugby',
    Volleyball: 'Vóley',
    Soccer: 'Fútbol',
    Users: 'Equipo',
    Swords: 'Artes marciales',
    Disc: 'Hockey',
    Brain: 'Aprendizaje',
    Smartphone: 'Celular',
    Palette: 'Arte',
    Monitor: 'Informática',
    Scissors: 'Costura',
    CookingPot: 'Cocina',
    Hammer: 'Oficios',
    BookOpen: 'Lectura',
    HeartPulse: 'Bienestar',
    Camera: 'Fotografía',
};

function iconName(value?: string | null): IconName {
    return value && Object.hasOwn(icons, value) ? (value as IconName) : 'Star';
}
function imageUrl(w?: Workshop) {
    return w?.cover_hash
        ? cover.url({ workshop: w.id, hash: w.cover_hash })
        : null;
}

export function WorkshopCover({
    workshop,
    compact = false,
    preview,
    icon,
}: {
    workshop?: Workshop;
    compact?: boolean;
    preview?: string | null;
    icon?: IconName;
}) {
    const Icon = icons[icon ?? iconName(workshop?.icon)];
    const src = preview === undefined ? imageUrl(workshop) : preview;
    const [failed, setFailed] = useState<string | null>(null);
    const show = src && src !== failed;

    return (
        <div
            aria-hidden="true"
            className={
                'relative isolate grid shrink-0 place-items-center overflow-hidden bg-pine text-gold ' +
                (compact ? 'size-12 rounded-xl' : 'aspect-[2.15] w-full')
            }
        >
            {show ? (
                <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setFailed(src)}
                    className="absolute inset-0 size-full object-cover"
                />
            ) : (
                <div className="absolute inset-0 -z-10 bg-linear-to-br from-leaf to-pine">
                    <div className="absolute -top-1/2 -right-1/4 aspect-square w-2/3 rounded-full border-[18px] border-white/10" />
                    <div className="absolute -bottom-2/3 -left-1/4 aspect-square w-2/3 rounded-full border-[28px] border-white/10" />
                </div>
            )}
            {(!compact || !show) && (
                <span
                    className={
                        show
                            ? 'absolute bottom-3 left-4 grid size-11 place-items-center rounded-full bg-gold text-pine shadow-md'
                            : 'relative'
                    }
                >
                    <Icon className={show || compact ? 'size-6' : 'size-14'} />
                </span>
            )}
        </div>
    );
}

export function CoverEditor({
    workshop,
    previewDetails,
}: {
    workshop?: Workshop;
    previewDetails?: ReactNode;
}) {
    const [icon, setIcon] = useState(iconName(workshop?.icon));
    const [preview, setPreview] = useState<string>();
    const [removed, setRemoved] = useState(false);
    const [key, setKey] = useState(0);
    useEffect(
        () => () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        },
        [preview],
    );

    return (
        <fieldset className="grid min-w-0 gap-4">
            <legend className="sr-only">Imagen del taller</legend>
            <div className="grid min-w-0 items-center gap-4 sm:grid-cols-2">
                <div className="overflow-hidden rounded-xl">
                    <WorkshopCover
                        workshop={workshop}
                        icon={icon}
                        preview={removed ? null : preview}
                    />
                    {previewDetails}
                </div>
                <div className="grid min-w-0 gap-2">
                    <label className="grid min-w-0 gap-1 text-sm font-semibold">
                        {workshop?.cover_hash
                            ? 'Reemplazar foto'
                            : 'Subir foto'}
                        <Input
                            key={key}
                            type="file"
                            className="h-11 min-w-0"
                            name="cover"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                setPreview(
                                    file
                                        ? URL.createObjectURL(file)
                                        : undefined,
                                );
                                setRemoved(false);
                            }}
                        />
                    </label>
                    <p className="text-xs text-muted-foreground">
                        JPG, PNG o WebP de hasta 2 MB. Se recomienda una foto
                        horizontal.
                    </p>
                    <input
                        type="hidden"
                        name="remove_cover"
                        value={removed ? '1' : '0'}
                    />
                    {(preview || workshop?.cover_hash) && (
                        <button
                            type="button"
                            className="min-h-11 w-fit text-sm font-medium underline underline-offset-4"
                            onClick={() => {
                                setKey(key + 1);
                                setPreview(undefined);
                                setRemoved(!preview && !removed);
                            }}
                        >
                            {preview
                                ? 'Descartar selección'
                                : removed
                                  ? 'Restaurar foto'
                                  : 'Quitar foto'}
                        </button>
                    )}
                </div>
            </div>
            <input type="hidden" name="icon" value={icon} />
            <div>
                <p className="mb-2 text-sm">
                    Ícono · <strong>{labels[icon]}</strong>
                </p>
                <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(icons) as IconName[]).map((name) => {
                        const Icon = icons[name];

                        return (
                            <button
                                key={name}
                                type="button"
                                aria-label={labels[name]}
                                title={labels[name]}
                                aria-pressed={icon === name}
                                onClick={() => setIcon(name)}
                                className="grid size-11 place-items-center rounded-lg border hover:bg-muted aria-pressed:border-pine aria-pressed:bg-pine aria-pressed:text-gold"
                            >
                                <Icon className="size-5" />
                            </button>
                        );
                    })}
                </div>
            </div>
        </fieldset>
    );
}
