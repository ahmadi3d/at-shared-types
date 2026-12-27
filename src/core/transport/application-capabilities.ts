/** Realtime freshness topics understood by this version of the application-event protocol. */
export const AT_REALTIME_TOPICS = ["enum-catalog", "ai-jobs"] as const;
export type AtRealtimeTopic = (typeof AT_REALTIME_TOPICS)[number];

export interface AtRealtimeTopicCapability {
    readonly audience: "public" | "authenticated";
    /** A degraded topic can still reconcile through its configured fallback. */
    readonly status: "ready" | "degraded";
}

export interface AtRealtimeCapabilities {
    readonly path: string;
    readonly topics: Readonly<Partial<Record<AtRealtimeTopic, AtRealtimeTopicCapability>>>;
}

/** Capabilities of the deployed application. This information does not grant authorization. */
export interface AtApplicationCapabilities {
    readonly realtime?: AtRealtimeCapabilities;
}
