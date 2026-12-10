import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_[data-icon=inline-start]]:-ml-0.5 [&_[data-icon=inline-end]]:-mr-0.5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 data-pressed:bg-primary/85",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40",
        outline:
          "border border-border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "min-h-7 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends Omit<
      React.ComponentProps<"button">,
      "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart"
    >,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean | undefined
  isDisabled?: boolean | undefined
  isPending?: boolean | undefined
  slot?: string | undefined
  onPress?: AriaButtonProps["onPress"] | undefined
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  disabled,
  isDisabled,
  isPending,
  slot,
  onClick,
  onPress,
  onFocus: _onFocus,
  onBlur: _onBlur,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, className }))

  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={classes}
        {...(onClick ? { onClick } : {})}
        {...(disabled !== undefined ? { disabled } : {})}
        {...props}
      />
    )
  }

  const resolvedDisabled = isDisabled ?? disabled
  const hasPressHandler = Boolean(onPress || onClick)

  const handlePress: NonNullable<AriaButtonProps["onPress"]> = (event) => {
    onPress?.(event)
    if (onClick) {
      onClick(event as unknown as React.MouseEvent<HTMLButtonElement>)
    }
  }

  return (
    <AriaButton
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={classes}
      {...(resolvedDisabled !== undefined ? { isDisabled: resolvedDisabled } : {})}
      {...(isPending !== undefined ? { isPending } : {})}
      {...(slot !== undefined ? { slot } : {})}
      {...(hasPressHandler ? { onPress: handlePress } : {})}
      {...(props as Omit<AriaButtonProps, "className" | "children">)}
    >
      {props.children}
    </AriaButton>
  )
}

export { Button, buttonVariants }
