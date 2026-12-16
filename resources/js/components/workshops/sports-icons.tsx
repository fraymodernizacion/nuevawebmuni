import type React from 'react';

export const Volleyball = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
    >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2c0 6.6-3.6 15-10 17" />
        <path d="M12 2c0 6.6 3.6 15 10 17" />
        <path d="M2 12h20" />
    </svg>
);

export const Basketball = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
    >
        <circle cx="12" cy="12" r="10" />
        <path d="M5.6 5.6c3.5 3.5 9.3 3.5 12.8 0" />
        <path d="M5.6 18.4c3.5-3.5 9.3-3.5 12.8 0" />
        <path d="M12 2v20" />
    </svg>
);

export const Soccer = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
    >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 17l-4-2.5v-4.5l4-2.5l4 2.5v4.5z" />
        <path d="M12 17v5" />
        <path d="M8 14.5L4 17" />
        <path d="M8 10L4 7" />
        <path d="M12 7.5V2" />
        <path d="M16 10l4-3" />
        <path d="M16 14.5l4 2.5" />
    </svg>
);

export const Rugby = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
    >
        <path
            d="M12 2c4.2 0 8 3.2 9 8c-1 4.8-4.8 8-9 8s-8-3.2-9-8c1-4.8 4.8-8 9-8"
            transform="rotate(-45 12 12)"
        />
        <path d="M8 8l8 8" />
        <path d="M10 10l1 1" />
        <path d="M13 13l1 1" />
    </svg>
);
