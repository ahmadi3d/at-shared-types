export function readMenuLanguageKey(value: unknown, invalid: () => never): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== "string" || !value.trim() || value.length > 200 || /[\u0000-\u001f\u007f]/.test(value))
        return invalid();
    return value;
}
