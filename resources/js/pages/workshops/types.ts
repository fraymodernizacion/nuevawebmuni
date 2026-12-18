export type Workshop = {
    id: number;
    icon: string | null;
    cover_hash: string | null;
    name: string;
    description: string | null;
    instructor: string | null;
    venue: string;
    schedule: string;
    min_age: number;
    max_age: number | null;
    capacity: number | null;
    registrations_count: number;
    open: boolean;
    visible?: boolean;
    forced_full: boolean;
};

export type Profile = Partial<
    Record<
        | 'name'
        | 'dni'
        | 'birth'
        | 'address'
        | 'phone'
        | 'email'
        | 'relationship'
        | 'emergency'
        | 'emergency_phone'
        | 'emergency_relationship'
        | 'medical'
        | 'blood_type'
        | 'insurance',
        string | null
    >
> & {
    saved?: {
        id: number;
        answers: Record<string, string | null>;
    };
};
export type Selection = {
    name: string;
    dni: string;
    age: number;
    token: string;
    registered: number[];
};
