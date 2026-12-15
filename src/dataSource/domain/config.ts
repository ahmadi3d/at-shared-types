import type { DataContractReference } from "../../dataContract/domain";

export interface StaticDataSourceConfig {
    data: unknown;
}

export interface EnumDataSourceConfig {
    enumKey: string;
}

export type DatabaseDataSourceObjectType =
    | "procedure"
    | "table";

export type DatabaseTableQueryOrderDirection =
    | "asc"
    | "desc";

export interface DatabaseTableQueryOrder {
    column: string;
    direction: DatabaseTableQueryOrderDirection;
}

export interface DatabaseTableQuery {
    /**
     * Physical database column names to return.
     *
     * An empty array means all columns.
     */
    columns: string[];

    /**
     * Maximum number of rows requested by the consumer.
     *
     * The backend must still enforce its own hard maximum.
     */
    limit: number;

    /**
     * Ordered list of database columns used for result ordering.
     */
    orderBy: DatabaseTableQueryOrder[];
}

interface DatabaseDataSourceConfigBase {
    database: string;
    schema: string;
    objectName: string;
}

export interface DatabaseProcedureDataSourceConfig extends DatabaseDataSourceConfigBase {
    objectType: "procedure";
    /** Zero-based result set selection. An omitted index preserves the provider's default. */
    resultSetIndex?: number;
}

export interface DatabaseTableDataSourceConfig extends DatabaseDataSourceConfigBase {
    objectType: "table";
    tableQuery: DatabaseTableQuery;
}

export type DatabaseDataSourceConfig =
    | DatabaseProcedureDataSourceConfig
    | DatabaseTableDataSourceConfig;

export interface ApiDataSourceConfig {
    apiDefinitionId: string;
}

export interface ManualDataSourceConfig {
    script: string;
}

export type { DataContractId, DataContractVersion } from "../../dataContract/domain";

/** DataSource adapter configuration for consuming a platform Data Contract. */
export type DataContractDataSourceConfig = DataContractReference;

/**
 * Maps each data-source type to its corresponding configuration.
 *
 * This is the source of truth for the relationship between:
 *
 *   type -> config
 */
export interface DataSourceConfigMap {
    static: StaticDataSourceConfig;
    enum: EnumDataSourceConfig;
    database: DatabaseDataSourceConfig;
    api: ApiDataSourceConfig;
    dataContract: DataContractDataSourceConfig;
    manual: ManualDataSourceConfig;
}

export type DataSourceType = keyof DataSourceConfigMap;

export type DataSourceConfig =
    DataSourceConfigMap[DataSourceType];
