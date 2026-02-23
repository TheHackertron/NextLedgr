import type { AuditAction } from '@nextledgr/shared-types';

export interface AuditEntry {
    userId: string;
    action: AuditAction;
    entityType: string;
    entityId: string;
    changes?: Record<string, unknown>;
    ip: string;
    userAgent: string;
}

export function createAuditEntry(entry: AuditEntry) {
    return {
        ...entry,
        timestamp: new Date(),
    };
}
