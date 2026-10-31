import type {
    DocumentExportActionOptions,
    DocumentExportEffectivePolicy,
    DocumentExportFormat,
    DocumentExportHistoryMode,
    DocumentExportPagePolicy,
    DocumentExportRetention,
    DocumentTemplateSummary,
    DocumentTemplateType,
} from "./domain";

export { locatePublishedDocumentExportCommands, documentExportCommandIdentityText } from './published-commands';

export const DOCUMENT_EXPORT_CONTRACT_VERSION = 1;
export const REPORT_EXECUTION_CONTRACT_VERSION = 1;
export const REPORT_EXECUTION_MAX_INPUT_BYTES = 32_768;
export const DOCUMENT_EXPORT_BYTES_PER_MB = 1_048_576;
export const DOCUMENT_EXPORT_DEFAULT_STANDARD_DAYS = 30;
export const DOCUMENT_EXPORT_DEFAULT_EPHEMERAL_DAYS = 1;
export const DOCUMENT_EXPORT_MAX_AUTHORED_SIZE_MB = 8192;
export const DOCUMENT_EXPORT_MAX_STANDARD_DAYS = 365;
export const DOCUMENT_EXPORT_MAX_EPHEMERAL_DAYS = 7;

function closedObject(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        && Object.keys(value).every(key => keys.includes(key));
}

/** Shared authoring validation; capability and effective server ceilings are checked separately. */
export function isDocumentExportActionOptions(value: unknown): value is DocumentExportActionOptions {
    if (!closedObject(value, ["templateId", "maxExportSizeMb", "exportBehavior", "historyMode"])) return false;
    if (value.templateId !== undefined
        && (typeof value.templateId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(value.templateId))) return false;
    if (value.maxExportSizeMb !== undefined && (typeof value.maxExportSizeMb !== "number"
        || !Number.isFinite(value.maxExportSizeMb) || value.maxExportSizeMb > DOCUMENT_EXPORT_MAX_AUTHORED_SIZE_MB
        || Math.floor(value.maxExportSizeMb * DOCUMENT_EXPORT_BYTES_PER_MB) < 1)) return false;
    if (value.exportBehavior !== undefined && value.exportBehavior !== "queue" && value.exportBehavior !== "wait") return false;
    return value.historyMode === undefined || value.historyMode === "standard" || value.historyMode === "ephemeral";
}

function validPageRetention(value: unknown, maximumDays: number, allowForever: boolean): boolean {
    if (!closedObject(value, ["kind", "days"])) return false;
    if (value.kind === "forever") return allowForever && !Object.prototype.hasOwnProperty.call(value, "days");
    return value.kind === "days" && typeof value.days === "number" && Number.isFinite(value.days)
        && value.days <= maximumDays && Math.floor(value.days * 86400) >= 1;
}

export function isDocumentExportPagePolicy(value: unknown): value is DocumentExportPagePolicy {
    if (!closedObject(value, ["version", "artifactRetention", "ephemeralRetention", "allowExternalGrants", "requireStandardHistory"])
        || value.version !== 1) return false;
    if (value.artifactRetention !== undefined && !validPageRetention(value.artifactRetention, DOCUMENT_EXPORT_MAX_STANDARD_DAYS, true)) return false;
    if (value.ephemeralRetention !== undefined && !validPageRetention(value.ephemeralRetention, DOCUMENT_EXPORT_MAX_EPHEMERAL_DAYS, false)) return false;
    if (value.allowExternalGrants !== undefined && typeof value.allowExternalGrants !== "boolean") return false;
    return value.requireStandardHistory === undefined || typeof value.requireStandardHistory === "boolean";
}

export const DOCUMENT_TEMPLATE_FORMATS = {
    docx: ["docx", "pdf"],
    html: ["html", "pdf"],
} as const satisfies Record<DocumentTemplateType, readonly DocumentExportFormat[]>;

export class DocumentExportContractError extends Error {
    constructor(public readonly code: string) {
        super(code);
        this.name = "DocumentExportContractError";
    }
}

/** Undefined alone means default. An explicit invalid ID never silently falls back. */
export function pinDocumentTemplate(
    format: DocumentExportFormat,
    templateId: string | undefined,
    template: DocumentTemplateSummary | null,
): { templateId: string; revisionId: string; sha256: string } | null {
    if (templateId === undefined) return null;
    if (
        !templateId
        || !template
        || template.templateId !== templateId
        || template.status !== "published"
        || !template.publishedRevision
    ) {
        throw new DocumentExportContractError("EXPORT_TEMPLATE_UNAVAILABLE");
    }
    const formats: readonly DocumentExportFormat[] = DOCUMENT_TEMPLATE_FORMATS[template.type];
    if (!formats.includes(format)) {
        throw new DocumentExportContractError("EXPORT_TEMPLATE_INCOMPATIBLE");
    }
    return {
        templateId,
        revisionId: template.publishedRevision.revisionId,
        sha256: template.publishedRevision.sha256,
    };
}

export function documentExportMbToBytes(value: number): number {
    const bytes = Math.floor(value * DOCUMENT_EXPORT_BYTES_PER_MB);
    if (!Number.isFinite(value) || value <= 0 || !Number.isSafeInteger(bytes) || bytes < 1) {
        throw new DocumentExportContractError("EXPORT_INVALID_SIZE_POLICY");
    }
    return bytes;
}

/** Backend input only: fields must come from trusted policy and authorization resolvers. */
export interface DocumentExportPolicyContext {
    action: DocumentExportActionOptions;
    requestedRetention?: DocumentExportRetention;
    defaultMaxExportSizeMb: number;
    absoluteMaxArtifactBytes: number;
    maxStandardDays: number;
    maxEphemeralDays: number;
    canOverrideSize: boolean;
    canExtendRetention: boolean;
    allowForever: boolean;
    canUseEphemeral: boolean;
    requireStandardHistory: boolean;
    allowExternalGrants: boolean;
}

export function resolveDocumentExportPolicy(
    context: DocumentExportPolicyContext,
): DocumentExportEffectivePolicy {
    const { action } = context;
    const historyMode: DocumentExportHistoryMode = action.historyMode ?? "standard";
    if (historyMode !== "standard" && historyMode !== "ephemeral") {
        throw new DocumentExportContractError("EXPORT_INVALID_HISTORY_MODE");
    }
    if (historyMode === "ephemeral" && (!context.canUseEphemeral || context.requireStandardHistory)) {
        throw new DocumentExportContractError("EXPORT_HISTORY_POLICY_DENIED");
    }
    if (action.maxExportSizeMb !== undefined && !context.canOverrideSize) {
        throw new DocumentExportContractError("EXPORT_SIZE_POLICY_DENIED");
    }
    const maxArtifactBytes = documentExportMbToBytes(
        action.maxExportSizeMb ?? context.defaultMaxExportSizeMb,
    );
    if (
        !Number.isSafeInteger(context.absoluteMaxArtifactBytes)
        || context.absoluteMaxArtifactBytes < 1
        || maxArtifactBytes > context.absoluteMaxArtifactBytes
    ) {
        throw new DocumentExportContractError("EXPORT_RESOURCE_LIMIT_EXCEEDED");
    }
    const defaultDays = historyMode === "ephemeral"
        ? DOCUMENT_EXPORT_DEFAULT_EPHEMERAL_DAYS : DOCUMENT_EXPORT_DEFAULT_STANDARD_DAYS;
    const artifactRetention = context.requestedRetention ?? { kind: "days", days: defaultDays };
    if (artifactRetention.kind === "forever") {
        if (historyMode === "ephemeral" || !context.canExtendRetention || !context.allowForever) {
            throw new DocumentExportContractError("EXPORT_RETENTION_POLICY_DENIED");
        }
    } else {
        const maxDays = historyMode === "ephemeral" ? context.maxEphemeralDays : context.maxStandardDays;
        if (
            artifactRetention.kind !== "days"
            || !Number.isFinite(artifactRetention.days)
            || artifactRetention.days <= 0
            || !Number.isFinite(maxDays)
            || maxDays < defaultDays
            || artifactRetention.days > maxDays
            || (artifactRetention.days > defaultDays && !context.canExtendRetention)
        ) {
            throw new DocumentExportContractError("EXPORT_RETENTION_POLICY_DENIED");
        }
    }
    return {
        historyMode,
        artifactRetention: { ...artifactRetention },
        maxArtifactBytes,
        allowExternalGrants: context.allowExternalGrants,
    };
}

/** Access expires at the deadline even if physical cleanup is delayed. */
export function documentExportAccessStatus(expiresAt: string | null, now: Date): "available" | "expired" {
    if (expiresAt === null) return "available";
    const deadline = Date.parse(expiresAt);
    if (!Number.isFinite(deadline) || !Number.isFinite(now.getTime())) {
        throw new DocumentExportContractError("EXPORT_INVALID_EXPIRY");
    }
    return now.getTime() >= deadline ? "expired" : "available";
}
