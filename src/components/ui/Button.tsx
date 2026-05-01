import { type ButtonHTMLAttributes, forwardRef } from 'react'
import clsx from 'clsx'

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'ghost'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'default', size = 'md', className, ...rest }, ref) => {
    const base = clsx(
      'btn',
      variant === 'primary' && 'btn-primary',
      variant === 'danger' && 'btn-danger',
      variant === 'ghost' && 'btn-ghost',
      size === 'sm' && 'text-xs px-2 py-1',
      className,
    )
    return <button ref={ref} className={base} {...rest} />
  },
)
Button.displayName = 'Button'
