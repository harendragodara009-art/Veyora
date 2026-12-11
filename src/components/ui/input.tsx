import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex min-h-[44px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm text-[#202326] placeholder:text-[#777777] transition-colors duration-150 focus:border-[#172B3A] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#172B3A] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[96px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#202326] placeholder:text-[#777777] transition-colors duration-150 focus:border-[#172B3A] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#172B3A] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
