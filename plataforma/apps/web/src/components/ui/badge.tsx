import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'font-mono-label inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium uppercase tracking-wider',
  {
    variants: {
      variant: {
        solid: 'bg-[#000000] text-[#FFFFFF]',
        mist: 'bg-[#F2F2F2] text-[#000000]',
        outline: 'border border-[#000000] bg-[#FFFFFF] text-[#000000]',
        subtle: 'border border-[#D9D9D9] bg-[#FFFFFF] text-[#595959]',
        neutral: 'bg-[#F2F2F2] text-[#000000]',
        inverted: 'border border-[#FFFFFF]/40 bg-[#242424] text-[#FFFFFF]',
      },
    },
    defaultVariants: {
      variant: 'mist',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
