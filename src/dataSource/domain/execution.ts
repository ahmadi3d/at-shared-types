import type { TabularResultBundle } from "../../tabular/domain";
import type { ReportExecutionData, ReportExecutionReceipt, ReportExecutionRequest } from '../../documentExport/report-execution';

/**
 * Runtime result of executing a DataSource.
 *
 * - raw: provider-native result.
 * - sourceValue: canonical provider value before DataSource transforms.
 * - value: final value after DataSource transforms.
 *
 * This type describes runtime execution data only. It is not part of the
 * persisted DataSourceBinding JSON contract.
 */
export interface DataSourceExecutionResult<
    TRaw = unknown,
    TSourceValue = unknown,
    TValue = unknown
> {
    raw: TRaw;
    sourceValue: TSourceValue;
    value: TValue;
    /** True when output includes simulated contract data; never implies a saved mutation. */
    simulation?: boolean;
    /**
     * Optional provider-neutral projection. When present it must describe value
     * after configured transforms, never retain stale provider-only rows.
     */
    tabular?: TabularResultBundle;
    /** Transient server attestation of this exact evaluation, never a persisted binding or authority grant. */
    reportExecution?: {
        request: ReportExecutionRequest;
        run: ReportExecutionReceipt;
        data: ReportExecutionData;
    };
}
