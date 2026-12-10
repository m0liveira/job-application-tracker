import type { ReactNode } from 'react';
import { CircleAlert, Info } from 'lucide-react';
import { ICON } from './icon';

const TONES = {
  info: { box: 'bg-primary-soft text-primary-soft-foreground', Icon: Info, role: 'status' },
  danger: { box: 'bg-danger-soft text-foreground', Icon: CircleAlert, role: 'alert' },
} as const;

export interface BannerProps {
  tone?: keyof typeof TONES;
  children: ReactNode;
  /** A link or small button at the end of the banner. */
  action?: ReactNode;
  className?: string;
}

/** Full-width notice inside the content area (§5). */
export function Banner({ tone = 'info', children, action, className = '' }: BannerProps) {
  const { box, Icon, role } = TONES[tone];
  return (
    <div role={role} className={`flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg px-4 py-3 ${box} ${className}`}>
      <Icon {...ICON} className={`mt-0.5 shrink-0 ${tone === 'danger' ? 'text-danger' : ''}`} />
      <div className="min-w-0 flex-1 basis-48 text-sm text-pretty">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
