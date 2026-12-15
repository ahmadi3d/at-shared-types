import type { AppCategoryId } from "../domain/app-category";

export const APP_CATEGORY_IDS = [1, 2, 3] as const;

export function isAppCategoryId(value: unknown): value is AppCategoryId {
    return value === 1 || value === 2 || value === 3;
}

/** Body fields carry numeric IDs; undefined and null retain distinct meanings. */
export function readAppCategoryId(value: unknown, invalid: () => never): AppCategoryId | null | undefined {
    if (value === undefined || value === null || isAppCategoryId(value)) return value;
    return invalid();
}

export function readAppCategoryQuery(value: unknown, invalid: () => never): AppCategoryId | null | undefined {
    if (value === undefined) return undefined;
    if (value === "null") return null;
    if (value === "1" || value === "2" || value === "3") return Number(value) as AppCategoryId;
    return invalid();
}
