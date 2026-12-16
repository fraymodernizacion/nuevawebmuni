import { usePage } from '@inertiajs/react';
export type SiteItem = {
    id: string;
    visible: boolean;
    title: string;
    url?: string | null;
    image?: string | null;
    text?: string | null;
    subtitle?: string;
    level?: string;
    phone?: string;
    email?: string;
    hours?: string;
    whatsapp?: string;
    price?: string;
    dates?: string;
    year?: string;
    ticket?: string;
    payment?: string;
    debt?: string;
};
export type Site = Record<string, SiteItem[]>;
export function useWebsite() {
    return usePage<{ website: Site }>().props.website;
}
export function phoneBook(site: Site) {
    return [
        ...site.rentasContact,
        ...site.juzgadoContact,
        ...site.contacts,
        ...site.sepelioContact,
        ...site.parqueContact,
    ];
}
