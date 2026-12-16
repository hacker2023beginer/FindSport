import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap',
  {
    variants: {
      variant: {
        neutral: 'bg-slate-100 text-slate-700',
        emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
        sky: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
        amber: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25',
        rose: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
        dark: 'bg-slate-900 text-white',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

export function statusBadgeVariant(status: string): BadgeProps['variant'] {
  switch (status) {
    case 'PUBLISHED':
    case 'CONFIRMED':
    case 'APPROVED':
      return 'emerald';
    case 'ON_MODERATION':
    case 'SUBMITTED':
      return 'amber';
    case 'REJECTED':
      return 'rose';
    default:
      return 'neutral';
  }
}
