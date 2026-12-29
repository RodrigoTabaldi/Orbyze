import type {
  RadarEditorialPitchStatus,
  RadarPitchAuditAction,
} from './radar-editorial-review.entity.js';

export interface PitchTransitionRule {
  readonly action: RadarPitchAuditAction;
  readonly allowedFrom: readonly RadarEditorialPitchStatus[];
  readonly toStatus: RadarEditorialPitchStatus;
  readonly requiresReason: boolean;
}

export const RADAR_PITCH_TRANSITIONS: readonly PitchTransitionRule[] = [
  {
    action: 'DRAFT_SAVED',
    allowedFrom: ['PENDING_REVIEW', 'NEEDS_REPORTING', 'APPROVED_FOR_EDITING', 'REJECTED'],
    toStatus: 'PENDING_REVIEW',
    requiresReason: false,
  },
  {
    action: 'REPORTING_REQUESTED',
    allowedFrom: ['PENDING_REVIEW', 'APPROVED_FOR_EDITING', 'REJECTED'],
    toStatus: 'NEEDS_REPORTING',
    requiresReason: true,
  },
  {
    action: 'APPROVED',
    allowedFrom: ['PENDING_REVIEW', 'NEEDS_REPORTING', 'APPROVED_FOR_EDITING'],
    toStatus: 'APPROVED_FOR_EDITING',
    requiresReason: false,
  },
  {
    action: 'REJECTED',
    allowedFrom: ['PENDING_REVIEW', 'NEEDS_REPORTING', 'APPROVED_FOR_EDITING'],
    toStatus: 'REJECTED',
    requiresReason: true,
  },
  {
    action: 'PUBLISHED',
    allowedFrom: ['PENDING_REVIEW', 'APPROVED_FOR_EDITING'],
    toStatus: 'PUBLISHED',
    requiresReason: false,
  },
  {
    action: 'CORRECTED',
    allowedFrom: ['PUBLISHED'],
    toStatus: 'PUBLISHED',
    requiresReason: true,
  },
  {
    action: 'WITHDRAWN',
    allowedFrom: ['PENDING_REVIEW', 'NEEDS_REPORTING', 'APPROVED_FOR_EDITING', 'PUBLISHED'],
    toStatus: 'WITHDRAWN',
    requiresReason: true,
  },
];

export function canTransitionPitchStatus(
  fromStatus: RadarEditorialPitchStatus,
  action: RadarPitchAuditAction,
): PitchTransitionRule | null {
  const rule = RADAR_PITCH_TRANSITIONS.find((entry) => entry.action === action);
  if (!rule) {
    return null;
  }
  if (!rule.allowedFrom.includes(fromStatus)) {
    return null;
  }
  return rule;
}
