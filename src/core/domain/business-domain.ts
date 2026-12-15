/** The trusted host supplies the application identity and registered domain key. */
export interface BusinessDomainReference {
    applicationId: string;
    domainKey: string;
}

/** Resource identities are qualified before a domain resolves or compares the local ID. */
export interface BusinessResourceReference extends BusinessDomainReference {
    resourceKind: string;
    resourceId: string;
}

/** Metadata returned by the registered customer lookup, without a database name or credentials. */
export interface CustomerLookupProviderDescriptor {
    providerKey: string;
    domain: BusinessDomainReference;
    title: string;
    searchAttributes: readonly ("name" | "customerKey" | "identity" | "mobile" | "phone" | "email")[];
}

/** The bounded selection retained in a form or sent with a workflow start. */
export interface RegisteredCustomerSelection {
    lookupProviderKey: string;
    customerId: string;
    customerKey: string;
    customerName: string;
    displayName?: string | null;
    nationalIdentifier?: string | null;
    nationalCode?: string | null;
    mobile?: string | null;
    phone?: string | null;
    email?: string | null;
}

export interface CustomerLookupPage {
    customers: RegisteredCustomerSelection[];
    hasMore: boolean;
}

const registrationKeyPattern = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

/** A supported key still requires resolution against the trusted host registry. */
export function isBusinessRegistrationKey(value: unknown): value is string {
    return typeof value === "string" && value.length <= 64 && registrationKeyPattern.test(value);
}

export function readPositiveSqlBigInt(value: unknown): string | null {
    if (typeof value === "number") {
        return Number.isSafeInteger(value) && value > 0 ? String(value) : null;
    }
    if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value)) {
        return null;
    }
    return BigInt(value) <= 9_223_372_036_854_775_807n ? value : null;
}
