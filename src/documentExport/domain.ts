import type { AtJsonObject } from "../core/domain/json.types";
import type { ReportExecutionData, ReportExecutionRequest } from "./report-execution";
import type { DocumentExportHistoryIdentity } from "./history";
export type { PublishedDocumentExportCommand } from './published-commands';

export type { DocumentHistoryQuery, DocumentExportHistoryQuery, ReportHistoryQuery, DocumentExportHistoryIdentity, DocumentExportGrantSummary,
    DocumentExportHistoryDetail, ReportHistoryState, ReportHistoryItem, ReportHistoryDetail } from "./history";

export type { ReportExecutionRequest, ReportExecutionData, ReportExecutionSource,
    ReportExecutionReceipt, ReportExecutionResult } from "./report-execution";

export type DocumentExportFormat = "docx" | "pdf" | "excel" | "csv" | "html";
export type DocumentTemplateType = "docx" | "html";
export type DocumentExportBehavior = "queue" | "wait";
export type DocumentExportHistoryMode = "standard" | "ephemeral";
export type DocumentExportJobState = "queued" | "processing" | "completed" | "failed" | "cancelled";
export type DocumentExportArtifactState = "pending" | "available" | "expired" | "purging" | "purged";

/** Authoring settings are requests. Only server-resolved published policy has authority. */
export interface DocumentExportActionOptions {
    templateId?: string;
    maxExportSizeMb?: number;
    exportBehavior?: DocumentExportBehavior;
    historyMode?: DocumentExportHistoryMode;
}

export interface DocumentExportPageReference {
    formId: string;
    formVersionId: string;
    actionId: string;
}

export type DocumentExportRetention =
    | { kind: "days"; days: number }
    | { kind: "forever" };

/** Literal form meta.exportPolicy, authorized and pinned by native publication. */
export interface DocumentExportPagePolicy {
    version: 1;
    artifactRetention?: DocumentExportRetention;
    ephemeralRetention?: { kind: "days"; days: number };
    allowExternalGrants?: boolean;
    requireStandardHistory?: boolean;
}

export interface DocumentExportMetadata {
    title: string;
    locale: "en" | "fa";
    direction: "ltr" | "rtl";
    /** Explicit output fields; this never expands the source adapter's field permissions. */
    columns?: { key: string; title: string; format?: "text" | "number" | "date" | "datetime" }[];
    header?: string;
    /** Embedded bounded raster only; backend validation never fetches an image URL. */
    logo?: { dataUrl: string; alt: string };
    layout?: "table" | "fields";
}

export interface DocumentExportSelection {
    mode: "all" | "selected" | "active" | "configured";
    tabIds: string[];
    /** Preserve native grid identity: numeric zero and string zero are distinct. */
    rowKeys?: (string | number)[];
}

export type DocumentExportSource =
    | { kind: "inline"; data: AtJsonObject | AtJsonObject[] }
    | {
        kind: "published";
        resourceId: string;
        parameters: AtJsonObject;
        selection: DocumentExportSelection;
        /** Return the original server result unchanged; the server verifies its execution digest and current source rights. */
        execution?: { runId: string; request: ReportExecutionRequest; data: ReportExecutionData };
    };

/** Clients cannot supply tenant, actor, byte cap, archive path, revision pin or worker authority. */
export interface CreateDocumentExportRequest {
    contractVersion: 1;
    format: DocumentExportFormat;
    source: DocumentExportSource;
    page?: DocumentExportPageReference;
    templateId?: string;
    fileName?: string;
    metadata?: DocumentExportMetadata;
    historyMode?: DocumentExportHistoryMode;
    requestedRetention?: DocumentExportRetention;
}

export interface DocumentTemplateRevision {
    revisionId: string;
    revision: number;
    sha256: string;
    originalFileName: string;
    sizeBytes: number;
    createdAt: string;
}

export interface DocumentTemplateSummary {
    templateId: string;
    name: string;
    type: DocumentTemplateType;
    status: "draft" | "published" | "disabled";
    compatibleFormats: DocumentExportFormat[];
    publishedRevision: DocumentTemplateRevision | null;
    /** Catalog metadata is scoped by the same native template read policy. */
    ownerUserId?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface DocumentTemplateUsage {
    jobCount: number;
    formCount: number;
}

/** Authoring metadata; archive identities and storage paths are never public DTO fields. */
export interface DocumentTemplateDetails {
    template: DocumentTemplateSummary;
    ownerUserId: string;
    version: number;
    latestRevision: DocumentTemplateRevision | null;
    usage: DocumentTemplateUsage;
}

export interface RenameDocumentTemplateRequest {
    expectedVersion: number;
    name: string;
}

export interface PublishDocumentTemplateRequest {
    expectedVersion: number;
    revisionId: string;
}

export interface ChangeDocumentTemplateStateRequest {
    expectedVersion: number;
}

/** Bounded authoring sample data. It never selects or executes a Report/API/database source. */
export interface PreviewDocumentTemplateRequest {
    revisionId: string;
    data?: AtJsonObject | AtJsonObject[];
    metadata?: DocumentExportMetadata;
}

export interface DocumentTemplateValidation {
    type: DocumentTemplateType;
    placeholders: string[];
}

export interface DocumentTemplateUploadResult {
    details: DocumentTemplateDetails;
    validation: DocumentTemplateValidation;
}

/** Read-only packaged examples; these identities never authorize catalog writes. */
export interface DocumentTemplateExample {
    slug: string;
    name: string;
    type: DocumentTemplateType;
    locale: "en" | "fa";
    direction: "ltr" | "rtl";
    fileName: string;
    sha256: string;
    sizeBytes: number;
    fixture: string;
}

export interface DocumentTemplateExampleFixture {
    data: AtJsonObject | AtJsonObject[];
    metadata: DocumentExportMetadata;
    generatedAt: string;
}

/** A pinned server decision, independent of browser observation. */
export interface DocumentExportEffectivePolicy {
    historyMode: DocumentExportHistoryMode;
    artifactRetention: DocumentExportRetention;
    maxArtifactBytes: number;
    allowExternalGrants: boolean;
}

export interface DocumentExportJob {
    /** Present in scoped history projections; it never establishes request authority. */
    history?: DocumentExportHistoryIdentity;
    contractVersion: 1;
    jobId: string;
    state: DocumentExportJobState;
    artifactState: DocumentExportArtifactState;
    format: DocumentExportFormat;
    createdAt: string;
    completedAt: string | null;
    expiresAt: string | null;
    dataCapturedAt: string;
    dataTiming: "acceptance";
    policy: DocumentExportEffectivePolicy;
    template: { templateId: string; revisionId: string; sha256: string } | null;
    reportRunId: string | null;
    result: { fileName: string; mimeType: string; sizeBytes: number } | null;
    failure: { code: string; messageKey: string } | null;
}

export interface DocumentExportPage<T> {
    items: T[];
    total: number;
    offset: number;
    limit: number;
}

export interface CreateDocumentExportGrantRequest {
    ttlSeconds: number;
    /** Omitted by default: previews and interrupted transfers are not one-shot uses. */
    maxRedemptions?: number;
}

/** Capability URL is returned once and never enters persistent job/history DTOs. */
export interface DocumentExportGrantReceipt {
    grantId: string;
    downloadUrl: string;
    expiresAt: string;
}
