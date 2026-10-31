const token = { type: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$" };
const decimalId = { type: "string", pattern: "^[1-9][0-9]{0,18}$" };
const row = {
    type: "object",
    maxProperties: 512,
    propertyNames: { not: { enum: ["__proto__", "prototype", "constructor"] } },
    additionalProperties: true,
};

/** Structural input only; actual publication, execution mode and source rights are server-owned. */
export const ReportExecutionRequestSchema = {
    type: "object",
    additionalProperties: false,
    required: ["contractVersion", "page", "resourceId", "parameters", "trigger"],
    properties: {
        contractVersion: { const: 1 },
        page: {
            type: "object", additionalProperties: false, required: ["formId", "formVersionId", "reportId"],
            properties: {
                formId: { type: "string", pattern: "^[1-9][0-9]{0,9}$" },
                formVersionId: { type: "string", pattern: "^[1-9][0-9]{0,9}$" },
                reportId: token,
            },
        },
        resourceId: token,
        parameters: row,
        formValues: row,
        trigger: { enum: ["explicit", "automatic"] },
    },
} as const;
const retention = {
    oneOf: [
        {
            type: "object",
            additionalProperties: false,
            required: ["kind", "days"],
            properties: {
                kind: { const: "days" },
                days: { type: "number", exclusiveMinimum: 0, maximum: 365 },
            },
        },
        {
            type: "object",
            additionalProperties: false,
            required: ["kind"],
            properties: { kind: { const: "forever" } },
        },
    ],
};

export const DocumentExportMetadataSchema = {
    type: "object",
    additionalProperties: false,
    required: ["title", "locale", "direction"],
    properties: {
        title: { type: "string", minLength: 1, maxLength: 200 },
        locale: { enum: ["en", "fa"] },
        direction: { enum: ["ltr", "rtl"] },
        header: { type: "string", maxLength: 1000 },
        layout: { enum: ["table", "fields"] },
        logo: {
            type: "object", additionalProperties: false, required: ["dataUrl", "alt"],
            properties: {
                dataUrl: { type: "string", maxLength: 350000, pattern: "^data:image/(png|jpeg|gif);base64," },
                alt: { type: "string", maxLength: 200 },
            },
        },
        columns: {
            type: "array",
            maxItems: 256,
            items: {
                type: "object",
                additionalProperties: false,
                required: ["key", "title"],
                properties: {
                    key: { type: "string", minLength: 1, maxLength: 128 },
                    title: { type: "string", minLength: 1, maxLength: 200 },
                    format: { enum: ["text", "number", "date", "datetime"] },
                },
            },
        },
    },
} as const;

/** Structural validation only; published policy and current authorization remain server duties. */
export const CreateDocumentExportRequestSchema = {
    type: "object",
    additionalProperties: false,
    required: ["contractVersion", "format", "source"],
    properties: {
        contractVersion: { const: 1 },
        format: { enum: ["docx", "pdf", "excel", "csv", "html"] },
        templateId: token,
        fileName: { type: "string", minLength: 1, maxLength: 180, pattern: "^[^\\x00-\\x1f\\x7f/\\\\]+$" },
        historyMode: { enum: ["standard", "ephemeral"] },
        requestedRetention: retention,
        page: {
            type: "object",
            additionalProperties: false,
            required: ["formId", "formVersionId", "actionId"],
            properties: { formId: decimalId, formVersionId: decimalId, actionId: token },
        },
        metadata: DocumentExportMetadataSchema,
        source: {
            oneOf: [
                {
                    type: "object",
                    additionalProperties: false,
                    required: ["kind", "data"],
                    properties: {
                        kind: { const: "inline" },
                        data: { oneOf: [row, { type: "array", maxItems: 100_000, items: row }] },
                    },
                },
                {
                    type: "object",
                    additionalProperties: false,
                    required: ["kind", "resourceId", "parameters", "selection"],
                    properties: {
                        kind: { const: "published" },
                        resourceId: token,
                        parameters: row,
                        execution: {
                            type: "object", additionalProperties: false, required: ["runId", "request", "data"],
                            properties: {
                                runId: { type: "string", pattern: "^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$" },
                                request: ReportExecutionRequestSchema,
                                data: {
                                    type: "object", additionalProperties: false, required: ["value"],
                                    properties: { value: {}, tabular: { type: "object" } },
                                },
                            },
                        },
                        selection: {
                            type: "object",
                            additionalProperties: false,
                            required: ["mode", "tabIds"],
                            properties: {
                                mode: { enum: ["all", "selected", "active", "configured"] },
                                tabIds: { type: "array", maxItems: 64, uniqueItems: true, items: token },
                                rowKeys: {
                                    type: "array",
                                    maxItems: 10_000,
                                    uniqueItems: true,
                                    items: { anyOf: [
                                        { type: "string", minLength: 1, maxLength: 128 },
                                        { type: "number", minimum: -Number.MAX_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER },
                                    ] },
                                },
                            },
                        },
                    },
                },
            ],
        },
    },
    allOf: [{
        if: { properties: { source: { properties: { kind: { const: "published" } } } } },
        then: { required: ["page"] },
    }],
} as const;
