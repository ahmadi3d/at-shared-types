import type { AppCategoryMetadata } from "../../core/domain/app-category";

export interface MenuNodeTranslation extends AppCategoryMetadata {
    /** Stable key supplied by the author, independent of the rendered label. */
    languageKey?: string;
}

/** Menu data supplies presentation/destinations; executable pages remain code-registered. */
export type PublishedMenuDestination =
    | {
        kind: "path";
        path: string
    }
    | {
        kind: "form";
        formId: number
    };

export interface PublishedMenuItem extends MenuNodeTranslation {
    id: string;
    label: string;
    icon?: string;
    visible: boolean;
    disabled: boolean;
    destination?: PublishedMenuDestination;
    children: PublishedMenuItem[];
}

export interface PublishedMenu {
    schemaVersion: 1;
    targetKey: "new-parto";
    menuId: number;
    revision: number;
    publishedAt: string;
    items: PublishedMenuItem[];
}
