import type { AtJsonObject } from "../core/domain/json.types";
import type { DocumentExportFormat, DocumentExportJob, DocumentExportPageReference } from "./domain";
import type { ReportExecutionSource } from "./report-execution";

/** Dates are UTC; the upper bound is exclusive. Actor filters require explicit admin access. */
export interface DocumentHistoryQuery {
    offset: number;
    limit: number;
    admin?: boolean;
    from?: string;
    to?: string;
    formId?: string;
    actorUserId?: string;
}

export interface DocumentExportHistoryQuery extends DocumentHistoryQuery {
    state?: DocumentExportJob["state"];
    format?: DocumentExportFormat;
    templateId?: string;
}

export interface ReportHistoryQuery extends DocumentHistoryQuery {
    state?: ReportHistoryState;
    format?: DocumentExportFormat;
    templateId?: string;
}

export interface DocumentExportHistoryIdentity {
    actor: { kind: "user" | "consumer"; id: string };
    page: DocumentExportPageReference | null;
    /** Actual Report invocation, distinct from the export-only captured dataset identity. */
    invocationId: string | null;
}

export interface DocumentExportGrantSummary {
    grantId: string;
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
    maxRedemptions: number | null;
    redemptionCount: number;
}

export interface DocumentExportHistoryDetail {
    job: DocumentExportJob;
    identity: DocumentExportHistoryIdentity;
    revision: number;
    /** Effective declared parameters, redacted again at the read boundary. */
    parameters: AtJsonObject;
    selection: { mode: string | null; tabIds: string[]; selectedRowCount: number | null };
    snapshot: { state: "available" | "expired" | "unavailable"; sizeBytes: number | null; capturedAt: string };
    /** Tokens and delivery URLs cannot be recovered from history. At most25 entries. */
    grants: { items: DocumentExportGrantSummary[]; total: number };
}

export type ReportHistoryState = "reserved" | "executing" | "completed" | "failed" | "cancelled";

export interface ReportHistoryItem {
    runId: string;
    actorUserId: string;
    page: { formId: string; formVersionId: string; reportId: string };
    resourceId: string;
    state: ReportHistoryState;
    trigger: "explicit" | "automatic";
    source: ReportExecutionSource | null;
    requestedAt: string;
    startedAt: string | null;
    capturedAt: string | null;
    finishedAt: string | null;
    failureCode: string | null;
    resultAvailability: "not-retained";
}

export interface ReportHistoryDetail extends ReportHistoryItem {
    parameters: AtJsonObject;
    resultShape: AtJsonObject | null;
    attempts: {
        epoch: number;
        state: "executing" | "completed" | "failed" | "abandoned";
        source: ReportExecutionSource;
        parameters: AtJsonObject;
        startedAt: string;
        finishedAt: string | null;
        failureCode: string | null;
    }[];
    /** At most25 outcomes. Ephemeral/removed jobs have no navigable history identity. */
    exports: {
        jobId: string | null;
        format: DocumentExportFormat;
        state: DocumentExportJob["state"];
        acceptedAt: string;
        completedAt: string | null;
        expiresAt: string | null;
        maxArtifactBytes: number;
        artifactBytes: number | null;
        failureCode: string | null;
    }[];
}
