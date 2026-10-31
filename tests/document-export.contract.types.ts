import type {
    CreateDocumentExportRequest,
    DocumentExportActionOptions,
    DocumentExportJob,
} from "../src/domain";

const objectExport: CreateDocumentExportRequest = {
    contractVersion: 1,
    format: "html",
    source: { kind: "inline", data: { invoiceNo: "FAKE-001", nested: { total: 42 } } },
};
const selectedRows: CreateDocumentExportRequest = {
    contractVersion: 1,
    format: "excel",
    page: { formId: "1", formVersionId: "2", actionId: "export-selected" },
    source: {
        kind: "published",
        resourceId: "report-resource",
        parameters: { cycle: "2026-10" },
        selection: { mode: "selected", tabIds: ["invoices"], rowKeys: ["fake-1", 0, "0"] },
    },
};
const independent: DocumentExportActionOptions = {
    exportBehavior: "wait",
    historyMode: "ephemeral",
    maxExportSizeMb: 2048.5,
};
// @ts-expect-error No old synchronous/async backend mode.
const synchronous: DocumentExportActionOptions = { exportBehavior: "sync" };
// @ts-expect-error SQL job state and artifact expiry are separate axes.
const expiredJob: DocumentExportJob["state"] = "expired";
// @ts-expect-error Public requests contain no actor authority.
const actorField: keyof CreateDocumentExportRequest = "invoker";
// @ts-expect-error Raw browser output caps are not public request authority.
const capField: keyof CreateDocumentExportRequest = "maxExportSizeMb";
// @ts-expect-error Worker execution cannot contain arbitrary SQL.
const query = { ...objectExport, source: { kind: "sql", query: "SELECT 1" } } satisfies CreateDocumentExportRequest;

void [objectExport, selectedRows, independent, synchronous, expiredJob, actorField, capField, query];
