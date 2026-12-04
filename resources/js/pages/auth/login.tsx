import { Form, Head } from '@inertiajs/react';
import AlertError from '@/components/alert-error';
import InputError from '@/components/input-error';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { register } from '@/routes';
import { miCatamarca, store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
    miCatamarcaLogin: boolean;
    miCatamarcaError?: string | null;
};

export default function Login({
    status,
    canResetPassword,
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
                                    <Label htmlFor="password">Contraseña</Label>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className="ml-auto text-sm"
                                            tabIndex={5}
                                        >
                                            ¿Olvidaste tu contraseña?
                                        </TextLink>
                                    )}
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

                            {miCatamarcaLogin && (
                                <>
                                    <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase">
                                        <span className="h-px flex-1 bg-border" />
                                        o
                                        <span className="h-px flex-1 bg-border" />
                                    </div>

                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full"
                                        tabIndex={6}
                                    >
                                        <a
                                            href={miCatamarca.url()}
                                            data-test="mi-catamarca-login-button"
                                        >
                                            <MiCatamarcaLogo />
                                            Ingresar con Mi Catamarca
                                        </a>
                                    </Button>
                                </>
                            )}
                        </div>

                        <div className="text-center text-sm text-muted-foreground">
                            ¿No tenés usuario?{' '}
                            <TextLink href={register()} tabIndex={5}>
                                Solicitar acceso
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>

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
    description: 'Ingresá con tu usuario municipal para continuar',
};
