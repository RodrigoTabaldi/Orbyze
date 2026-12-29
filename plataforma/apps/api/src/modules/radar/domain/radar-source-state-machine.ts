import type { RadarSourceAuditAction, RadarSourceStatus } from './radar-source.entity.js';

export type RadarGovernanceAction = 'APPROVE' | 'PAUSE' | 'RESUME' | 'ARCHIVE' | 'RESTORE_DRAFT';

export interface RadarTransitionRule {
  readonly action: RadarGovernanceAction;
  readonly fromStatus: RadarSourceStatus;
  readonly toStatus: RadarSourceStatus;
  readonly auditAction: RadarSourceAuditAction;
  readonly requiresReason: boolean;
}

export const RADAR_TRANSITION_RULES: readonly RadarTransitionRule[] = [
  {
    action: 'APPROVE',
    fromStatus: 'DRAFT',
    toStatus: 'APPROVED',
    auditAction: 'APPROVED',
    requiresReason: false,
  },
  {
    action: 'PAUSE',
    fromStatus: 'APPROVED',
    toStatus: 'PAUSED',
    auditAction: 'PAUSED',
    requiresReason: true,
  },
  {
    action: 'RESUME',
    fromStatus: 'PAUSED',
    toStatus: 'APPROVED',
    auditAction: 'RESUMED',
    requiresReason: false,
  },
  {
    action: 'ARCHIVE',
    fromStatus: 'DRAFT',
    toStatus: 'ARCHIVED',
    auditAction: 'ARCHIVED',
    requiresReason: true,
  },
  {
    action: 'ARCHIVE',
    fromStatus: 'APPROVED',
    toStatus: 'ARCHIVED',
    auditAction: 'ARCHIVED',
    requiresReason: true,
  },
  {
    action: 'ARCHIVE',
    fromStatus: 'PAUSED',
    toStatus: 'ARCHIVED',
    auditAction: 'ARCHIVED',
    requiresReason: true,
  },
  {
    action: 'RESTORE_DRAFT',
    fromStatus: 'ARCHIVED',
    toStatus: 'DRAFT',
    auditAction: 'UPDATED',
    requiresReason: false,
  },
];

export function resolveRadarTransition(
  currentStatus: RadarSourceStatus,
  action: RadarGovernanceAction,
): RadarTransitionRule | null {
  return (
    RADAR_TRANSITION_RULES.find(
      (rule) => rule.fromStatus === currentStatus && rule.action === action,
    ) ?? null
  );
}
