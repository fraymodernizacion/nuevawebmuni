import { Head, Link, useHttp } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    create,
    index,
    renew,
    roster,
    searchPrevious,
} from '@/routes/admin/colonies';

type Match = {
    id: number;
    name: string;
    dni: string;
    guardian: string;
    locality: string;
    currentId: number | null;
    status: 'waiting' | 'confirmed' | 'cancelled' | null;
};
type Results = { matches: Match[]; more: boolean };
const statuses = {
    confirmed: 'Ya inscripto',
    waiting: 'En lista de espera',
    cancelled: 'Baja registrada',
};

export default function Renewals({
    year,
    previousYear,
    total,
}: {
    year: number;
    previousYear: number;
    total: number;
}) {
    const search = useHttp<{ term: string }, Results>({ term: '' });
    const [results, setResults] = useState<Results | null>(null);
    const [error, setError] = useState('');
    const failed = () =>
        setError('No pudimos consultar el padrón. Volvé a intentar.');

    return (
        <div className="mx-auto grid w-full max-w-4xl min-w-0 gap-5 p-4 sm:p-7">
            <Head title={'Reinscripciones ' + year} />
            <Link
                href={index()}
                className="inline-flex min-h-10 items-center gap-2 justify-self-start text-sm font-semibold"
            >
                <ArrowLeft size={16} />
                Volver a Colonias
            </Link>
            <section className="grid gap-4 rounded-2xl bg-[#103644] p-5 text-white sm:p-7">
                <div>
                    <p className="text-sm font-medium text-teal-100">
                        Colonias de verano · Padrón {previousYear}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                        Reinscribir para {year}
                    </h1>
                </div>
                {total > 0 ? (
                    <form
                        className="grid gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();

                            if (search.processing) {
                                return;
                            }

                            setError('');
                            setResults(null);
                            void search
                                .post(searchPrevious.url(), {
                                    onSuccess: (data) => setResults(data),
                                    onError: (errors) =>
                                        setError(
                                            errors.term ??
                                                'Revisá la búsqueda.',
                                        ),
                                    onNetworkError: failed,
                                    onHttpException: failed,
                                })
                                .catch(() => undefined);
                        }}
                    >
                        <label className="font-medium" htmlFor="previous-term">
                            Nombre o DNI del participante o del tutor
                        </label>
                        <div className="flex flex-wrap gap-2">
                            <Input
                                id="previous-term"
                                type="search"
                                required
                                minLength={3}
                                maxLength={100}
                                autoComplete="off"
                                placeholder="Apellido o DNI completo"
                                className="h-12 min-w-0 basis-52 bg-white text-base text-slate-950 placeholder:text-slate-500 max-sm:grow sm:flex-1 dark:bg-white"
                                disabled={search.processing}
                                value={search.data.term}
                                onChange={(e) => {
                                    search.setData('term', e.target.value);
                                    setResults(null);
                                    setError('');
                                }}
                            />
                            <Button
                                variant="secondary"
                                className="h-12 max-sm:w-full"
                                disabled={search.processing}
                            >
                                <Search />
                                {search.processing ? 'Buscando…' : 'Buscar'}
                            </Button>
                        </div>
                        <p className="text-sm text-teal-100">
                            Usá al menos tres letras. Con el DNI del tutor podés
                            buscar a todos sus chicos.
                        </p>
                    </form>
                ) : (
                    <p>
                        Todavía no hay inscripciones de {previousYear}{' '}
                        disponibles para consultar.
                    </p>
                )}
            </section>
            {error && (
                <p role="alert" className="text-destructive">
                    {error}
                </p>
            )}
            {results && (
                <section className="grid gap-3" aria-live="polite">
                    <h2 className="font-semibold">
                        {results.more
                            ? 'Primeras 25 coincidencias. Agregá otro nombre o el DNI para precisar la búsqueda.'
                            : results.matches.length === 0
                              ? 'No encontramos coincidencias. Revisá el nombre o el DNI.'
                              : results.matches.length === 1
                                ? '1 participante'
                                : results.matches.length + ' participantes'}
                    </h2>
                    {results.matches.map((row) => (
                        <article
                            key={row.id}
                            className="grid items-center gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_auto]"
                        >
                            <div className="grid gap-1 text-sm wrap-anywhere">
                                <h3 className="text-lg font-semibold">
                                    {row.name}
                                </h3>
                                <p>
                                    DNI {row.dni}{' '}
                                    {row.locality && ' · ' + row.locality}
                                </p>
                                <p className="text-muted-foreground">
                                    Tutor · {row.guardian || 'Sin informar'}
                                </p>
                                {row.status && (
                                    <strong>
                                        {statuses[row.status]} · {year}
                                    </strong>
                                )}
                            </div>
                            <Button
                                asChild
                                variant={row.currentId ? 'outline' : 'default'}
                                className="min-h-11"
                            >
                                <Link
                                    href={
                                        row.currentId
                                            ? roster({
                                                  query: {
                                                      ficha: row.currentId,
                                                  },
                                              })
                                            : renew(row.id)
                                    }
                                >
                                    {row.currentId
                                        ? 'Ver ficha ' + year
                                        : 'Reinscribir'}
                                    <ArrowRight />
                                </Link>
                            </Button>
                        </article>
                    ))}
                </section>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm">
                <p>¿Es su primera vez en la colonia?</p>
                <Button variant="outline" asChild>
                    <Link href={create()}>Nueva inscripción</Link>
                </Button>
            </div>
        </div>
    );
}
