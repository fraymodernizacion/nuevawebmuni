import { Form, Head } from '@inertiajs/react';
import AlertError from '@/components/alert-error';
import InputError from '@/components/input-error';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { miCatamarca, store } from '@/routes/login';

type Props = {
    status?: string;
    passwordLogin: boolean;
    miCatamarcaLogin: boolean;
    miCatamarcaError?: string | null;
};

export default function Login({
    status,
    passwordLogin,
    miCatamarcaLogin,
    miCatamarcaError,
}: Props) {
    return (
        <>
            <Head title="Ingresar" />

            {miCatamarcaError && (
                <div className="mb-6">
                    <AlertError
                        title="No se pudo ingresar con Mi Catamarca"
                        errors={[miCatamarcaError]}
                    />
                </div>
            )}

            {miCatamarcaLogin ? (
                <Button asChild className="min-h-12 w-full rounded-xl">
                    <a
                        href={miCatamarca.url()}
                        data-test="mi-catamarca-login-button"
                    >
                        <MiCatamarcaLogo /> Ingresar con Mi Catamarca
                    </a>
                </Button>
            ) : passwordLogin ? (
                <Form
                    {...store.form()}
                    resetOnSuccess={['password']}
                    className="flex flex-col gap-6"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-6">
                                <div className="grid gap-2">
                                    <Label htmlFor="username">
                                        Usuario, email o DNI
                                    </Label>
                                    <Input
                                        id="username"
                                        type="text"
                                        name="username"
                                        required
                                        autoFocus
                                        tabIndex={1}
                                        autoComplete="username"
                                        placeholder="usuario, email o DNI"
                                    />
                                    <InputError message={errors.username} />
                                </div>

                                <div className="grid gap-2">
                                    <div className="flex items-center">
                                        <Label htmlFor="password">
                                            Contraseña
                                        </Label>
                                    </div>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        required
                                        tabIndex={2}
                                        autoComplete="current-password"
                                        placeholder="Contraseña"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <div className="flex items-center space-x-3">
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        tabIndex={3}
                                    />
                                    <Label htmlFor="remember">Recordarme</Label>
                                </div>

                                <Button
                                    type="submit"
                                    className="mt-4 w-full"
                                    tabIndex={4}
                                    disabled={processing}
                                    data-test="login-button"
                                >
                                    {processing && <Spinner />}
                                    Ingresar
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <p
                    role="status"
                    className="rounded-xl border bg-muted p-4 text-sm"
                >
                    El acceso con Mi Catamarca no está disponible en este
                    momento. Consultá con el administrador municipal.
                </p>
            )}

            {status && (
                <div className="mb-4 text-center text-sm font-medium text-green-600">
                    {status}
                </div>
            )}
        </>
    );
}

Login.layout = {
    title: 'Acceso interno municipal',
    description: 'Validá tu identidad para ingresar al panel municipal.',
};
