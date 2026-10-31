export interface PublishedDocumentExportCommand {
    /** Exact semantic JSON location within the immutable published definition. */
    path: (string | number)[];
    ownerId: string;
    actionId: string;
    commandId?: string;
    eventName?: string;
    placement?: 'standalone' | 'row' | 'toolbar' | 'footer';
    tabId?: string;
    disabled: boolean;
    dynamic: boolean;
    config: Record<string, unknown>;
}

interface Scope {
    ownerId: string;
    disabled: boolean;
    dynamic: boolean;
    commandId?: string;
    eventName?: string;
    placement?: PublishedDocumentExportCommand['placement'];
    tabId?: string;
}

const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const containers = new Set([
    'command', 'commands', 'resultGrid', 'configuration', 'tabs', 'items',
    'rowCommands', 'toolbarCommands', 'footerCommands',
]);

/**
 * Walk execution containers only. Business data, source bindings, authoring recipes
 * and arbitrary action values never become export actions by resembling a Command.
 */
export function locatePublishedDocumentExportCommands(definition: unknown): PublishedDocumentExportCommand[] {
    if (!record(definition) || definition.schemaVersion !== 3 || !record(definition.entities)) return [];
    const result: PublishedDocumentExportCommand[] = [];
    let nodes = 0;
    const visit = (path: (string | number)[]) => {
        if (++nodes > 10000 || path.length > 32) throw new Error('Published command traversal limit exceeded.');
    };
    const flow = (value: unknown, path: (string | number)[], scope: Scope) => {
        visit(path);
        if (!record(value) || !Array.isArray(value.rules)) return;
        value.rules.forEach((rule, ruleIndex) => {
            if (!record(rule) || !Array.isArray(rule.actions)) return;
            rule.actions.forEach((action, actionIndex) => {
                const actionPath = [...path, 'rules', ruleIndex, 'actions', actionIndex];
                visit(actionPath);
                if (!record(action) || action.type !== 'document.export' || typeof action.id !== 'string') return;
                result.push({ ...scope, path: actionPath, actionId: action.id,
                    disabled: scope.disabled || rule.enabled === false || action.enabled === false,
                    config: record(action.config) ? action.config : {},
                });
            });
        });
    };
    const events = (value: unknown, path: (string | number)[], scope: Scope) => {
        if (!record(value)) return;
        for (const [eventName, handler] of Object.entries(value)) {
            flow(handler, [...path, eventName], { ...scope, eventName });
        }
    };
    const commands = (value: unknown, path: (string | number)[], scope: Scope): void => {
        visit(path);
        if (Array.isArray(value)) {
            value.forEach((item, index) => commands(item, [...path, index], scope));
            return;
        }
        if (!record(value)) return;
        if (value.version === 1 && typeof value.id === 'string' && record(value.flow)) {
            flow(value.flow, [...path, 'flow'], { ...scope, commandId: value.id,
                dynamic: scope.dynamic || value.enabledWhen !== undefined,
            });
            return;
        }
        const tabId = typeof value.tabId === 'string' ? value.tabId
            : typeof value.id === 'string' && ['rowCommands', 'toolbarCommands', 'footerCommands'].some(key => value[key] !== undefined)
                ? value.id : scope.tabId;
        for (const [key, item] of Object.entries(value)) {
            if (!containers.has(key)) continue;
            const placement = key === 'rowCommands' ? 'row' : key === 'toolbarCommands' ? 'toolbar'
                : key === 'footerCommands' ? 'footer' : scope.placement;
            commands(item, [...path, key], { ...scope, tabId, placement });
        }
    };
    events(definition.events, ['events'], { ownerId: '@page', disabled: false, dynamic: false });
    for (const [ownerId, entity] of Object.entries(definition.entities)) {
        if (!record(entity) || entity.id !== ownerId || !record(entity.properties)) continue;
        const bindings = record(entity.propertyBindings) ? entity.propertyBindings : {};
        const scope: Scope = { ownerId, disabled: entity.properties.disabled === true,
            dynamic: bindings.disabled !== undefined, placement: 'standalone' };
        events(entity.events, ['entities', ownerId, 'events'], scope);
        commands(entity.properties, ['entities', ownerId, 'properties'], scope);
    }
    return result;
}

/** Hash this exact UTF-8 text with SHA-256 and prefix its lowercase hex digest with cmd-. */
export function documentExportCommandIdentityText(command: PublishedDocumentExportCommand): string {
    return JSON.stringify(['at.document-export.command/v1', command.path]);
}
