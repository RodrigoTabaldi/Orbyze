import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold',
    'transition-[color,background-color,border-color,transform] duration-[var(--orbyze-motion-fast)] ease-[var(--orbyze-ease)] active:scale-[0.98]',
    'disabled:pointer-events-none disabled:opacity-50',
    'min-h-[44px] min-w-[44px] select-none cursor-pointer',
  ].join(' '),
  {
    variants: {
      variant: {
        primary: 'rounded-full bg-[#000000] text-[#FFFFFF] hover:bg-[#242424]',
        inverted: 'rounded-full bg-[#FFFFFF] text-[#000000] hover:bg-[#F2F2F2]',
        secondary:
          'rounded-full border border-[#D9D9D9] bg-[#F2F2F2] text-[#000000] hover:border-[#000000] hover:bg-[#FFFFFF]',
        outline:
          'rounded-full border border-[#000000] bg-[#FFFFFF] text-[#000000] hover:bg-[#000000] hover:text-[#FFFFFF]',
        outlineDark:
          'rounded-full border border-[#FFFFFF] bg-transparent text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#000000]',
        ghost: 'rounded-lg bg-transparent text-[#000000] hover:bg-[#F2F2F2]',
        ghostDark: 'rounded-lg bg-transparent text-[#FFFFFF] hover:bg-[#242424]',
      },
      size: {
        sm: 'px-4 py-2 text-xs',
        md: 'px-5 py-2.5 text-sm',
        lg: 'px-6 py-3 text-base',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
