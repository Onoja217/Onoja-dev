import { CheckCircle2, Loader, AlertCircle } from 'lucide-react';
import type { ProjectStatus } from '@/data/portfolio';

const config: Record<ProjectStatus, { label: string; Icon: typeof CheckCircle2; classes: string }> = {
  live: {
    label: 'Live',
    Icon: CheckCircle2,
    classes: 'bg-success-500/15 text-success-600 dark:text-success-400',
  },
  'in-development': {
    label: 'In Development',
    Icon: Loader,
    classes: 'bg-warning-500/15 text-warning-600 dark:text-warning-400',
  },
  'pilot-validation': {
    label: 'Pilot Validation',
    Icon: AlertCircle,
    classes: 'bg-accent-500/15 text-accent-600 dark:text-accent-400',
  },
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { label, Icon, classes } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur ${classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
