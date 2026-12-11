import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-[2px] text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B3A] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-[#172B3A] text-white hover:bg-[#10202C]',
        forest: 'bg-[#263D32] text-white hover:bg-[#1C2F26]',
        champagne: 'bg-[#B89563] text-[#172B3A] hover:bg-[#A68352]',
        outline:
          'border border-[#172B3A] bg-transparent text-[#172B3A] hover:bg-[#172B3A] hover:text-white',
        subtle:
          'border border-[#E2DDD3] bg-white text-[#202326] hover:border-[#172B3A] hover:bg-[#F6F4EF]',
        ghost: 'bg-transparent text-[#202326] hover:bg-[#EDE9E0]',
      },
      size: {
        sm: 'min-h-[40px] px-4 py-2 text-xs',
        md: 'min-h-[44px] px-6 py-2.5 text-sm',
        lg: 'min-h-[48px] px-8 py-3 text-sm',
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
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);

Button.displayName = 'Button';
