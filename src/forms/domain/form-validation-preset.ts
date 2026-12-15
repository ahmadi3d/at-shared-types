import {
    compileFormPattern,
    FORM_PATTERN_INPUT_LIMIT,
    FORM_VALIDATION_MESSAGE_LIMIT,
    normalizeFormPatternDigits,
    type FormValidationPresetInput,
} from "./form-pattern-validation";

export const FORM_VALIDATION_PRESET_NAME_LIMIT = 120;
export const FORM_VALIDATION_PRESET_DESCRIPTION_LIMIT = 1000;
export const FORM_VALIDATION_PRESET_SAMPLE_LIMIT = 20;

interface PresetFailure {
    status: "invalid-metadata" | "invalid-pattern" | "unsupported-pattern" | "pattern-limit" |
        "invalid-samples" | "unexpected-sample-result";
}

const record = (value: unknown): value is Record<string, unknown> =>
    value != null && typeof value === "object" && !Array.isArray(value);

export function readFormValidationPresetInput(value: unknown):
    { status: "valid"; preset: FormValidationPresetInput } | PresetFailure {
    if (!record(value) || Object.keys(value).length !== 8) return { status: "invalid-metadata" };
    const { name, description, pattern, patternFlags, normalizeDigits, defaultMessage, formatOnly, samples } = value;
    if (typeof name !== "string" || !name.trim() || name.length > FORM_VALIDATION_PRESET_NAME_LIMIT ||
        typeof description !== "string" || description.length > FORM_VALIDATION_PRESET_DESCRIPTION_LIMIT ||
        typeof defaultMessage !== "string" || !defaultMessage.trim() || defaultMessage.length > FORM_VALIDATION_MESSAGE_LIMIT ||
        typeof normalizeDigits !== "boolean" || typeof formatOnly !== "boolean") {
        return { status: "invalid-metadata" };
    }
    if (typeof pattern !== "string" || !pattern || typeof patternFlags !== "string") {
        return { status: "invalid-pattern" };
    }
    const compiled = compileFormPattern(pattern, patternFlags);
    if (compiled.status !== "valid") {
        return { status: compiled.status === "limit" ? "pattern-limit" : `${compiled.status}-pattern` };
    }
    if (!Array.isArray(samples) || samples.length > FORM_VALIDATION_PRESET_SAMPLE_LIMIT) {
        return { status: "invalid-samples" };
    }
    const checkedSamples: FormValidationPresetInput["samples"] = [];
    for (const sample of samples) {
        if (!record(sample) || Object.keys(sample).length !== 2 ||
            typeof sample.value !== "string" || sample.value.length > FORM_PATTERN_INPUT_LIMIT ||
            typeof sample.expectedMatch !== "boolean") {
            return { status: "invalid-samples" };
        }
        const result = compiled.test(normalizeDigits ? normalizeFormPatternDigits(sample.value) : sample.value);
        if (result === "limit") return { status: "pattern-limit" };
        if ((result === "match") !== sample.expectedMatch) return { status: "unexpected-sample-result" };
        checkedSamples.push({ value: sample.value, expectedMatch: sample.expectedMatch });
    }
    return {
        status: "valid",
        preset: {
            name: name.trim(), description, pattern, patternFlags, normalizeDigits,
            defaultMessage, formatOnly, samples: checkedSamples,
        },
    };
}
