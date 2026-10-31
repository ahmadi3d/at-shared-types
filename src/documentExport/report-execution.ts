import type { AtJsonObject, AtJsonValue } from "../core/domain/json.types";
import type { TabularResultBundle } from "../tabular/domain";

/** Identity hints only. The server resolves the published Report and establishes actor/source authority. */
export interface ReportExecutionRequest {
    contractVersion: 1;
    page: { formId: string; formVersionId: string; reportId: string };
    resourceId: string;
    parameters: AtJsonObject;
    /** Raw native binding input, separate from invocation parameters; never persisted as an audit frame. */
    formValues?: AtJsonObject;
    /** The native published execution mode separately verifies this hint. */
    trigger: "explicit" | "automatic";
}

export interface ReportExecutionData {
    value: AtJsonValue;
    tabular?: TabularResultBundle;
}

export interface ReportExecutionSource {
    sourceKind: "database" | "api" | "static" | "enum" | "dataContract" | "computed";
    sourceRevision: string;
    mode: "onDemand" | "reactive";
}

export interface ReportExecutionReceipt {
    /** Actual evaluation lifecycle identity, distinct from an export-only captured-dataset record. */
    runId: string;
    state: "completed";
    provenance: "server-execution";
    requestedAt: string;
    startedAt: string;
    capturedAt: string;
    source: ReportExecutionSource;
    /** A metadata-only replay cannot recover discarded data. */
    resultAvailability: "available" | "not-retained";
}

export interface ReportExecutionResult {
    contractVersion: 1;
    run: ReportExecutionReceipt;
    data?: ReportExecutionData;
}
