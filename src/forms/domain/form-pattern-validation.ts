/** The serializable validation extension for a text field. A pin keeps its copied pattern independent of the library. */
export interface FormPatternValidation {
    pattern?: string;
    patternFlags?: string;
    normalizeDigits?: boolean;
    patternPreset?: FormValidationPresetPin;
    message?: string;
}

export interface FormValidationPresetPin {
    presetId: number;
    version: number;
}

export interface FormValidationSample {
    value: string;
    expectedMatch: boolean;
}

export interface FormValidationPresetInput {
    name: string;
    description: string;
    pattern: string;
    patternFlags: string;
    normalizeDigits: boolean;
    defaultMessage: string;
    formatOnly: boolean;
    samples: FormValidationSample[];
}

export interface FormValidationPresetVersion extends FormValidationPresetInput, FormValidationPresetPin {
    createdAt: string;
}

export const FORM_VALIDATION_MESSAGE_LIMIT = 500;
export const FORM_PATTERN_SOURCE_LIMIT = 256;
export const FORM_PATTERN_INPUT_LIMIT = 1024;

const stateLimit = 512;
const compileWorkLimit = 4096;
const workLimit = 300_000;
const repeatLimit = 128;

type Input = readonly string[];
type Assertion = (input: Input, position: number) => boolean;

type Term =
    | { kind: "character"; accepts: (value: string) => boolean }
    | { kind: "assertion"; accepts: Assertion }
    | { kind: "sequence" | "choice"; terms: Term[] }
    | { kind: "repeat"; term: Term; minimum: number; maximum: number };

interface State {
    next: number[];
    accepts?: (value: string) => boolean;
    assertion?: Assertion;
}

type CompiledPattern =
    | { status: "valid"; test: (value: string) => "match" | "mismatch" | "limit" }
    | { status: "invalid" | "unsupported" | "limit" };

type PatternFailure = Exclude<CompiledPattern["status"], "valid">;

class PatternError extends Error {
    constructor(readonly status: PatternFailure) {
        super(status);
    }
}

export function normalizeFormPatternDigits(value: string): string {
    return value.replace(/[\u0660-\u0669\u06f0-\u06f9]/gu, digit => String(digit.charCodeAt(0) & 15));
}

function parse(source: string, flags: string): Term {
    let cursor = 0;
    const word = new RegExp("^\\w$", flags);
    const lineBreak = (value: string | undefined) => value !== undefined && /^[\n\r\u2028\u2029]$/u.test(value);
    const character = (atom: string): Term => {
        // Each native expression is exactly one already parsed atom. The caller supplies one Unicode character.
        const expression = new RegExp("^(?:" + atom + ")$", flags);
        return { kind: "character", accepts: value => expression.test(value) };
    };

    function choice(): Term {
        const alternatives: Term[] = [];
        do {
            const terms: Term[] = [];
            while (cursor < source.length && source[cursor] !== ")" && source[cursor] !== "|") {
                terms.push(repeat(atom()));
            }
            alternatives.push({ kind: "sequence", terms });
        } while (source[cursor] === "|" && ++cursor);
        return alternatives.length === 1 ? alternatives[0] : { kind: "choice", terms: alternatives };
    }

    function atom(): Term {
        const start = cursor;
        const current = source[cursor++];
        if (current === "(") {
            if (source[cursor] === "?") {
                if (source.slice(cursor, cursor + 2) !== "?:") throw new PatternError("unsupported");
                cursor += 2;
            }
            const group = choice();
            cursor++;
            return group;
        }
        if (current === "^" || current === "$") {
            const multiline = flags.includes("m");
            return { kind: "assertion", accepts: (input, position) => current === "^"
                ? position === 0 || multiline && lineBreak(input[position - 1])
                : position === input.length || multiline && lineBreak(input[position]) };
        }
        if (current === "[") {
            while (cursor < source.length) {
                const next = source[cursor++];
                if (next === "]") break;
                if (next === "\\") cursor++;
            }
        } else if (current === "\\") {
            const escaped = source[cursor++];
            // Native Unicode non-boundaries can match at a position inside a surrogate pair.
            if (escaped === "B") throw new PatternError("unsupported");
            if (escaped === "b") {
                const isWord = (value: string | undefined) => value !== undefined && word.test(value);
                return { kind: "assertion", accepts: (input, position) =>
                    isWord(input[position - 1]) !== isWord(input[position]) };
            }
            if (/^[1-9k]$/u.test(escaped)) throw new PatternError("unsupported");
            if (escaped === "p" || escaped === "P" || escaped === "u" && source[cursor] === "{") {
                cursor = source.indexOf("}", cursor) + 1;
            } else if (escaped === "u") {
                const unit = Number.parseInt(source.slice(cursor, cursor + 4), 16);
                cursor += 4;
                // A Unicode expression treats a consecutive escaped surrogate pair as one character.
                if (unit >= 0xd800 && unit <= 0xdbff && /^\\u[dD][c-fC-F][0-9a-fA-F]{2}/u.test(source.slice(cursor))) {
                    cursor += 6;
                }
            } else if (escaped === "x") {
                cursor += 2;
            } else if (escaped === "c") {
                cursor++;
            }
        } else {
            const codePoint = source.codePointAt(start);
            if (codePoint !== undefined && codePoint > 0xffff) cursor++;
        }
        return character(source.slice(start, cursor));
    }

    function repeat(term: Term): Term {
        const token = source[cursor];
        let minimum: number;
        let maximum: number;
        if (token === "*" || token === "+" || token === "?") {
            minimum = token === "+" ? 1 : 0;
            maximum = token === "?" ? 1 : Infinity;
            cursor++;
        } else if (token === "{") {
            const match = /^\{(\d+)(,(\d*))?\}/u.exec(source.slice(cursor))!;
            minimum = Number(match[1]);
            maximum = match[2] === undefined ? minimum : match[3] ? Number(match[3]) : Infinity;
            cursor += match[0].length;
        } else {
            return term;
        }
        if (minimum > repeatLimit || maximum !== Infinity && maximum > repeatLimit) throw new PatternError("limit");
        // Greedy and lazy forms have the same boolean acceptance.
        if (source[cursor] === "?") cursor++;
        return { kind: "repeat", term, minimum, maximum };
    }

    return choice();
}

/** Thompson NFA matching visits each state once per character, even for overlapping or nested repetitions. */
export function compileFormPattern(source: string, authoredFlags = ""): CompiledPattern {
    if (typeof source !== "string") return { status: "invalid" };
    if (source.length > FORM_PATTERN_SOURCE_LIMIT) return { status: "limit" };
    if (typeof authoredFlags !== "string" || authoredFlags.length > 4 || !/^[imsu]*$/u.test(authoredFlags) || new Set(authoredFlags).size !== authoredFlags.length) {
        return { status: "unsupported" };
    }
    const flags = authoredFlags.includes("u") ? authoredFlags : authoredFlags + "u";
    try {
        // Validate complete syntax, without executing the authored expression.
        new RegExp(source, flags);
    } catch {
        return { status: "invalid" };
    }

    const states: State[] = [];
    function add(state: State): number {
        if (states.length >= stateLimit) throw new PatternError("limit");
        states.push(state);
        return states.length - 1;
    }
    let compileWork = 0;
    function compile(term: Term, next: number): number {
        if (++compileWork > compileWorkLimit) throw new PatternError("limit");
        switch (term.kind) {
            case "character":
                return add({ accepts: term.accepts, next: [next] });
            case "assertion":
                return add({ assertion: term.accepts, next: [next] });
            case "sequence":
                return term.terms.reduceRight((target, child) => compile(child, target), next);
            case "choice":
                return add({ next: term.terms.map(child => compile(child, next)) });
            case "repeat": {
                let start = next;
                if (term.maximum === Infinity) {
                    start = add({ next: [next] });
                    states[start].next.push(compile(term.term, start));
                } else {
                    for (let index = term.minimum; index < term.maximum; index++) {
                        start = add({ next: [next, compile(term.term, start)] });
                    }
                }
                for (let index = 0; index < term.minimum; index++) start = compile(term.term, start);
                return start;
            }
        }
    }

    try {
        const accept = add({ next: [] });
        const start = compile(parse(source, flags), accept);
        return {
            status: "valid",
            test(value) {
                if (value.length > FORM_PATTERN_INPUT_LIMIT) return "limit";
                const input = Array.from(value);
                let active: number[] = [];
                let work = 0;
                for (let position = 0; position <= input.length; position++) {
                    const seen = new Uint8Array(states.length);
                    const remaining = [...active, start];
                    active = [];
                    while (remaining.length) {
                        const index = remaining.pop()!;
                        if (seen[index]) continue;
                        seen[index] = 1;
                        if (++work > workLimit) return "limit";
                        if (index === accept) return "match";
                        const state = states[index];
                        if (state.accepts) {
                            if (position < input.length && state.accepts(input[position])) active.push(...state.next);
                        } else if (!state.assertion || state.assertion(input, position)) {
                            remaining.push(...state.next);
                        }
                    }
                }
                return "mismatch";
            },
        };
    } catch (error) {
        return { status: error instanceof PatternError ? error.status : "unsupported" };
    }
}

/** The field/tester/server all validate the same bounded input without changing the stored user value. */
export function testFormPattern(
    config: Pick<FormPatternValidation, "pattern" | "patternFlags" | "normalizeDigits">,
    value: string,
): "match" | "mismatch" | PatternFailure {
    if (value.length > FORM_PATTERN_INPUT_LIMIT) return "limit";
    const compiled = compileFormPattern(config.pattern ?? "", config.patternFlags);
    if (compiled.status !== "valid") return compiled.status;
    return compiled.test(config.normalizeDigits ? normalizeFormPatternDigits(value) : value);
}

