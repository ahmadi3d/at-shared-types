/** Stable IDs from the EBPMS App Category catalogue. */
export type AppCategoryId = 1 | 2 | 3;
export type AppCategoryCode = "shared" | "telecom" | "gas";

export interface AppCategoryCatalogItem {
    appCategoryId: AppCategoryId;
    code: AppCategoryCode;
    /** Source display label, resolved in the current locale by the consumer. */
    title: string;
    isActive: boolean;
}

export interface AppCategoryMetadata {
    /** On edit, omission preserves the saved category and null clears it. */
    appCategoryId?: AppCategoryId | null;
}

export interface AppCategoryFilter {
    /** Omit for All. Use null (query token: "null") for No Category. */
    appCategoryId?: AppCategoryId | null;
}
