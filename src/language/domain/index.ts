import type { AppCategoryMetadata } from "../../core/domain/app-category";

export interface LanguageTermDto extends AppCategoryMetadata {
    languageTermId: number;
    languageId: number;
    termIn: string;
    termOut: string | null;
    rowVersion?: string;
}

export interface LanguageTermCreateInput extends AppCategoryMetadata {
    languageId: number;
    termIn: string;
    termOut: string;
}

export interface LanguageTermEditInput extends Omit<LanguageTermCreateInput, "languageId"> {
    expectedRowVersion: string;
}
