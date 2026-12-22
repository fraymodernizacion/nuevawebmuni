import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const weekdays = [
    { name: 'Lunes', short: 'Lun' },
    { name: 'Martes', short: 'Mar' },
    { name: 'Miércoles', short: 'Mié' },
    { name: 'Jueves', short: 'Jue' },
    { name: 'Viernes', short: 'Vie' },
    { name: 'Sábado', short: 'Sáb' },
    { name: 'Domingo', short: 'Dom' },
] as const;

type Day = (typeof weekdays)[number]['name'];
type Turn = { id: number; days: Day[]; start: string; end: string };
type Schedule = { manual: boolean; text: string; turns: Turn[] };

function emptyTurn(id: number): Turn {
    return { id, days: [], start: '', end: '' };
}

function isDay(value: string): value is Day {
    return weekdays.some(({ name }) => name === value);
}

export function initialSchedule(text: string): Schedule {
    const turns = text.split(' · ').flatMap((line, id) => {
        const match =
            /^(.*) de ([0-2][0-9]:[0-5][0-9]) a ([0-2][0-9]:[0-5][0-9])$/.exec(
                line,
            );

        if (!match) {
            return [];
        }

        const days = match[1].split(', ');
        const [, , start, end] = match;

        return days.every(isDay) && start < end && end <= '23:59'
            ? [{ id, days, start, end }]
            : [];
    });

    return {
        manual: Boolean(text) && turns.length !== text.split(' · ').length,
        text,
        turns:
            turns.length === text.split(' · ').length ? turns : [emptyTurn(0)],
    };
}

export function scheduleText(schedule: Schedule): string {
    return schedule.manual
        ? schedule.text
        : schedule.turns
              .filter(
                  ({ days, start, end }) =>
                      days.length && start && end && start < end,
              )
              .map(
                  ({ days, start, end }) =>
                      `${days.join(', ')} de ${start} a ${end}`,
              )
              .join(' · ');
}

export function scheduleError(schedule: Schedule): string | null {
    if (schedule.manual) {
        return schedule.text.trim() ? null : 'Completá los días y horarios.';
    }

    for (const [index, turn] of schedule.turns.entries()) {
        if (!turn.days.length || !turn.start || !turn.end) {
            return `Elegí los días y las horas del turno ${index + 1}.`;
        }

        if (turn.end <= turn.start) {
            return `La hora de fin del turno ${index + 1} debe ser posterior al inicio.`;
        }

        if (
            schedule.turns
                .slice(0, index)
                .some(
                    (previous) =>
                        previous.start < turn.end &&
                        turn.start < previous.end &&
                        turn.days.some((day) => previous.days.includes(day)),
                )
        ) {
            return `El turno ${index + 1} se superpone con otro turno del mismo día.`;
        }
    }

    return scheduleText(schedule).length > 255
        ? 'El horario supera los 255 caracteres. Agrupá los días que compartan horario.'
        : null;
}

export default function ScheduleEditor({
    schedule,
    onChange,
    error,
}: {
    schedule: Schedule;
    onChange: (schedule: Schedule) => void;
    error?: string;
}) {
    function changeTurn(turn: Turn) {
        onChange({
            ...schedule,
            turns: schedule.turns.map((previous) =>
                previous.id === turn.id ? turn : previous,
            ),
        });
    }

    return (
        <div className="grid gap-3">
            <input
                type="hidden"
                name="schedule"
                value={scheduleText(schedule)}
            />
            {schedule.manual ? (
                <label className="grid gap-1.5 text-sm font-medium">
                    Días y horarios en texto
                    <Input
                        className="h-11 text-base sm:text-sm"
                        value={schedule.text}
                        required
                        maxLength={255}
                        aria-invalid={!!error}
                        onChange={(event) =>
                            onChange({ ...schedule, text: event.target.value })
                        }
                    />
                </label>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">
                        Marcá todos los días que comparten horario. Agregá otro
                        turno si las horas son distintas.
                    </p>
                    {schedule.turns.map((turn, index) => (
                        <fieldset
                            key={turn.id}
                            className="grid min-w-0 gap-3 rounded-xl border bg-muted/30 p-3"
                        >
                            <legend className="px-1 text-sm font-semibold">
                                Turno {index + 1}
                            </legend>
                            <div className="flex flex-wrap gap-1.5">
                                {weekdays.map(({ name, short }) => (
                                    <label
                                        key={name}
                                        className="cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            aria-label={name}
                                            className="peer sr-only"
                                            checked={turn.days.includes(name)}
                                            onChange={(event) => {
                                                const selected =
                                                    event.target.checked;
                                                const days = weekdays
                                                    .map((day) => day.name)
                                                    .filter((day) =>
                                                        day === name
                                                            ? selected
                                                            : turn.days.includes(
                                                                  day,
                                                              ),
                                                    );
                                                changeTurn({ ...turn, days });
                                            }}
                                        />
                                        <span className="grid min-h-11 min-w-11 place-items-center rounded-lg border bg-background px-2 text-sm font-medium peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                                            {short}
                                        </span>
                                    </label>
                                ))}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                                    Hora de inicio
                                    <Input
                                        type="time"
                                        className="h-11 min-w-0 px-2 text-base sm:text-sm"
                                        required
                                        value={turn.start}
                                        onChange={(event) =>
                                            changeTurn({
                                                ...turn,
                                                start: event.target.value,
                                            })
                                        }
                                    />
                                </label>
                                <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                                    Hora de fin
                                    <Input
                                        type="time"
                                        className="h-11 min-w-0 px-2 text-base sm:text-sm"
                                        required
                                        value={turn.end}
                                        onChange={(event) =>
                                            changeTurn({
                                                ...turn,
                                                end: event.target.value,
                                            })
                                        }
                                    />
                                </label>
                            </div>
                            {schedule.turns.length > 1 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="min-h-11 justify-self-end"
                                    aria-label={`Quitar turno ${index + 1}`}
                                    onClick={() =>
                                        onChange({
                                            ...schedule,
                                            turns: schedule.turns.filter(
                                                ({ id }) => id !== turn.id,
                                            ),
                                        })
                                    }
                                >
                                    <Trash2 aria-hidden="true" /> Quitar turno
                                </Button>
                            )}
                        </fieldset>
                    ))}
                </>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
                {!schedule.manual && (
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        onClick={() =>
                            onChange({
                                ...schedule,
                                turns: [
                                    ...schedule.turns,
                                    emptyTurn(
                                        Math.max(
                                            ...schedule.turns.map(
                                                ({ id }) => id,
                                            ),
                                        ) + 1,
                                    ),
                                ],
                            })
                        }
                    >
                        <Plus aria-hidden="true" /> Agregar turno
                    </Button>
                )}
                <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11"
                    onClick={() =>
                        onChange({
                            ...schedule,
                            manual: !schedule.manual,
                            text: schedule.manual
                                ? schedule.text
                                : scheduleText(schedule) || schedule.text,
                        })
                    }
                >
                    {schedule.manual
                        ? 'Elegir días y horas'
                        : 'Escribir horario libre'}
                </Button>
            </div>
        </div>
    );
}
