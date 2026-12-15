import type { AtJsonObject } from "../../core/domain/json.types";
import type { AppCategoryMetadata } from "../../core/domain/app-category";

/** App Category is catalogue metadata and does not change a published definition. */
export interface FormManagerCreateInput extends AppCategoryMetadata {
    title: string;
    description?: string | null;
    dataJson: string;
}

export interface FormManagerEditInput extends FormManagerCreateInput {
    formId: number;
}

export interface FormManagerRecordDto extends FormManagerEditInput {
    id: number;
}

export interface PublishedFormDto extends AppCategoryMetadata {
    formId: number;
    versionId: number;
    title: string;
    definition: AtJsonObject;
}
