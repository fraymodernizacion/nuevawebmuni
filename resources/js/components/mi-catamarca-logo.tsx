import type { ImgHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Mi Catamarca mark for "Ingresar con Mi Catamarca" buttons. Decorative: the
 * button text already names the provider.
 */
export default function MiCatamarcaLogo({
    className,
    ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img
            src="/images/mi-catamarca.png"
            alt=""
            aria-hidden="true"
            width={248}
            height={599}
            className={cn('h-5 w-auto shrink-0', className)}
            {...props}
        />
    );
}
