import { BadgeVariantKey } from '@/src/lib/badge-variants';
import { ProjectStatus } from '@/src/lib/types';

export const PROJECT_STATUS_OPTIONS: {
  value: ProjectStatus;
  labelKey: string;
  variant: BadgeVariantKey;
}[] = [
  { value: 'PLANNED', labelKey: 'project.statusPlanned', variant: 'info' },
  { value: 'IN_PROGRESS', labelKey: 'project.statusInProgress', variant: 'warning' },
  { value: 'COMPLETED', labelKey: 'project.statusCompleted', variant: 'success' },
];

export const getProjectStatusMeta = (status: ProjectStatus) =>
  PROJECT_STATUS_OPTIONS.find((item) => item.value === status) ?? {
    value: status,
    labelKey: 'project.statusInProgress',
    variant: 'neutral' as BadgeVariantKey,
  };
