import { createInertiaApp } from '@inertiajs/react';
import { GlobalRequestIndicator } from '@/components/global-request-indicator';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome' ||
                name === 'home' ||
                name === 'cabinet' ||
                name === 'news' ||
                name === 'procurements' ||
                name === 'boletin' ||
                name === 'juzgado-faltas' ||
                name === 'rentas' ||
                name === 'sepelio' ||
                name === 'citizen-portal' ||
                name.startsWith('complaints/public/') ||
                name.startsWith('intake/public/') ||
                name.startsWith('education/') ||
                name === 'workshops/public' ||
                name === 'colonies/public' ||
                name === 'colonies/credentials':
                return null;
            case name.startsWith('inventory/quick/'):
                return null;
            case name.startsWith('inventory/labels/print'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <GlobalRequestIndicator />
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
