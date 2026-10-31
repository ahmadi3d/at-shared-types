const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
    DOCUMENT_TEMPLATE_FORMATS,
    documentExportMbToBytes,
    pinDocumentTemplate,
    resolveDocumentExportPolicy,
    documentExportAccessStatus,
} = require("../dist/protocol.cjs");

const context = (patch = {}) => ({
    action: {},
    defaultMaxExportSizeMb: 100,
    absoluteMaxArtifactBytes: 8 * 1024 ** 3,
    maxStandardDays: 365,
    maxEphemeralDays: 7,
    canOverrideSize: true,
    canExtendRetention: true,
    allowForever: true,
    canUseEphemeral: true,
    requireStandardHistory: false,
    allowExternalGrants: false,
    ...patch,
});
const errorCode = (code) => (error) => error.code === code;
const template = (type = "docx") => ({
    templateId: "fixture-template",
    name: "Fake template",
    type,
    status: "published",
    compatibleFormats: [...DOCUMENT_TEMPLATE_FORMATS[type]],
    publishedRevision: {
        revisionId: "fixture-revision-1",
        revision: 1,
        sha256: "a".repeat(64),
        originalFileName: `fixture.${type}`,
        sizeBytes: 1024,
        createdAt: "2026-10-28T00:00:00Z",
    },
});

test("all default formats and exact template compatibility, without fallback for explicit IDs", () => {
    for (const format of ["docx", "pdf", "excel", "csv", "html"]) {
        assert.equal(pinDocumentTemplate(format, undefined, null), null);
        for (const type of ["docx", "html"]) {
            const run = () => pinDocumentTemplate(format, "fixture-template", template(type));
            if (DOCUMENT_TEMPLATE_FORMATS[type].includes(format)) assert.equal(run().revisionId, "fixture-revision-1");
            else assert.throws(run, errorCode("EXPORT_TEMPLATE_INCOMPATIBLE"));
        }
    }
    for (const unavailable of [null, { ...template(), status: "disabled" },
        { ...template(), status: "draft" }, { ...template(), publishedRevision: null },
        { ...template(), templateId: "other" }]) {
        assert.throws(() => pinDocumentTemplate("pdf", "fixture-template", unavailable), errorCode("EXPORT_TEMPLATE_UNAVAILABLE"));
    }
    assert.throws(() => pinDocumentTemplate("pdf", "", template()), errorCode("EXPORT_TEMPLATE_UNAVAILABLE"));
});

test("accepted template pin cannot change when the catalog publishes another revision", () => {
    const catalog = template();
    const pin = pinDocumentTemplate("docx", catalog.templateId, catalog);
    catalog.publishedRevision.revisionId = "fixture-revision-2";
    catalog.publishedRevision.sha256 = "b".repeat(64);
    assert.deepEqual(pin, { templateId: "fixture-template", revisionId: "fixture-revision-1", sha256: "a".repeat(64) });
});

test("local MB replaces global default, supports GB budgets and rejects unsafe sizes", () => {
    assert.equal(resolveDocumentExportPolicy(context()).maxArtifactBytes, 100 * 1024 ** 2);
    for (const mb of [5, 200, 2048.5]) {
        assert.equal(resolveDocumentExportPolicy(context({ action: { maxExportSizeMb: mb } })).maxArtifactBytes, mb * 1024 ** 2);
    }
    for (const value of [0, -1, NaN, Infinity, Number.MAX_SAFE_INTEGER, Number.MIN_VALUE]) {
        assert.throws(() => documentExportMbToBytes(value), errorCode("EXPORT_INVALID_SIZE_POLICY"));
    }
    assert.throws(() => resolveDocumentExportPolicy(context({ action: { maxExportSizeMb: 9000 } })), errorCode("EXPORT_RESOURCE_LIMIT_EXCEEDED"));
    assert.throws(() => resolveDocumentExportPolicy(context({ action: { maxExportSizeMb: 1 }, canOverrideSize: false })), errorCode("EXPORT_SIZE_POLICY_DENIED"));
});

test("standard and ephemeral retention are independent of queue/wait observation", () => {
    for (const exportBehavior of ["queue", "wait"]) {
        for (const historyMode of ["standard", "ephemeral"]) {
            const result = resolveDocumentExportPolicy(context({ action: { exportBehavior, historyMode } }));
            assert.equal(result.historyMode, historyMode);
            assert.deepEqual(result.artifactRetention, { kind: "days", days: historyMode === "standard" ? 30 : 1 });
        }
    }
    assert.throws(() => resolveDocumentExportPolicy(context({ action: { historyMode: "ephemeral" }, requireStandardHistory: true })), errorCode("EXPORT_HISTORY_POLICY_DENIED"));
    assert.throws(() => resolveDocumentExportPolicy(context({ action: { historyMode: "ephemeral" }, canUseEphemeral: false })), errorCode("EXPORT_HISTORY_POLICY_DENIED"));
});

test("extended or forever retention needs authority; ephemeral is bounded and cannot be forever", () => {
    const forever = { kind: "forever" };
    assert.deepEqual(resolveDocumentExportPolicy(context({ requestedRetention: forever })).artifactRetention, forever);
    for (const patch of [{ canExtendRetention: false }, { allowForever: false }, { action: { historyMode: "ephemeral" } }]) {
        assert.throws(() => resolveDocumentExportPolicy(context({ requestedRetention: forever, ...patch })), errorCode("EXPORT_RETENTION_POLICY_DENIED"));
    }
    for (const days of [0, -1, NaN, Infinity, 366]) {
        assert.throws(() => resolveDocumentExportPolicy(context({ requestedRetention: { kind: "days", days } })), errorCode("EXPORT_RETENTION_POLICY_DENIED"));
    }
    assert.throws(() => resolveDocumentExportPolicy(context({ requestedRetention: { kind: "days", days: 31 }, canExtendRetention: false })), errorCode("EXPORT_RETENTION_POLICY_DENIED"));
    assert.throws(() => resolveDocumentExportPolicy(context({ action: { historyMode: "ephemeral" }, requestedRetention: { kind: "days", days: 8 } })), errorCode("EXPORT_RETENTION_POLICY_DENIED"));
});

test("expiry uses an inclusive UTC boundary, separate from physical purge", () => {
    const deadline = "2026-11-27T12:00:00.000Z";
    assert.equal(documentExportAccessStatus(deadline, new Date("2026-11-27T11:59:59.999Z")), "available");
    assert.equal(documentExportAccessStatus(deadline, new Date(deadline)), "expired");
    assert.equal(documentExportAccessStatus(null, new Date(deadline)), "available");
    assert.throws(() => documentExportAccessStatus("invalid", new Date()), errorCode("EXPORT_INVALID_EXPIRY"));
});
