import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/80',
        secondary:
          'bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80',
        destructive:
          'bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20',
        outline:
          'border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground',
        ghost:
          'hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50',
        link: 'text-primary underline-offset-4 hover:underline',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.ComponentProps<'span'>,
    VariantProps<typeof badgeVariants> {
  /**
   * Base UI style render prop (ví dụ `<Badge render={<a href="..." />}>Link</Badge>`).
   */
  render?: React.ReactElement<Record<string, unknown>> | undefined;
}

function Badge({
  className,
  variant = 'default',
  render,
  children,
  ...props
}: BadgeProps) {
  const classes = cn(badgeVariants({ variant }), className);

  if (render && React.isValidElement(render)) {
    const existingClassName =
      typeof render.props.className === 'string' ? render.props.className : undefined;
    const mergedChildren = children ?? (render.props.children as React.ReactNode);

    return React.cloneElement(render, {
      ...props,
      ...render.props,
      'data-slot': 'badge',
      'data-variant': variant ?? 'default',
      className: cn(classes, existingClassName),
      children: mergedChildren,
    });
  }

  return (
    <span
      data-slot="badge"
      data-variant={variant ?? 'default'}
      className={classes}
      {...props}
    >
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
