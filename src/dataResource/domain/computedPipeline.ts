import type { DataTransform } from "../../dataSource/domain/transform";

export type ComputedPipelineValueExpression =
    | { type: "path"; path: string }
    | { type: "constant"; value: unknown };

export type ComputedPipelineErrorPolicy = "fail" | "skip" | "null";
export type ComputedPipelineCollectionMode = "collect" | "enrich";

export interface ComputedPipelineOperationBase {
    id: string;
    enabled?: boolean;
    name?: string;
    /** Stable result name exposed as results.<output>. */
    output: string;
}

export interface ComputedPipelineInvokeOperation extends ComputedPipelineOperationBase {
    type: "resource.invoke";
    /** V1 invokes only on-demand Source resources. */
    resourceId: string;
    /** Empty means invoke without a request. Keys are literal properties, not paths. */
    request: Record<string, ComputedPipelineValueExpression>;
}

export interface ComputedPipelineTransformOperation extends ComputedPipelineOperationBase {
    type: "transform";
    input: ComputedPipelineValueExpression;
    transform: DataTransform;
}

export interface ComputedPipelineForEachOperation extends ComputedPipelineOperationBase {
    type: "forEach";
    items: ComputedPipelineValueExpression;
    steps: ComputedPipelineOperation[];
    collect: ComputedPipelineValueExpression;
    /** Omitted in persisted V1 means collect. */
    collectionMode?: ComputedPipelineCollectionMode;
    /** A single safe property segment, required for enrich. */
    enrichProperty?: string;
    /** Omitted means error; overwrite must be an explicit author choice. */
    enrichCollisionPolicy?: "error" | "overwrite";
    concurrency?: number;
    errorPolicy?: ComputedPipelineErrorPolicy;
}

export type ComputedPipelineOperation =
    | ComputedPipelineInvokeOperation
    | ComputedPipelineTransformOperation
    | ComputedPipelineForEachOperation;

/** Persisted native Computed resource pipeline. Legacy resources retain inputs + transform. */
export interface ComputedDataPipeline {
    version: 1;
    steps: ComputedPipelineOperation[];
    /** Defaults to the last enabled operation, or the inputs when there are no enabled operations. */
    output?: ComputedPipelineValueExpression;
}
