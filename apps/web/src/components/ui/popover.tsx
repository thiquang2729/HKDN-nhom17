import * as React from "react"
import { cn } from "cn"
import {
  Dialog,
  DialogTrigger,
  OverlayArrow,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
} from "react-aria-components"

const PopoverTrigger = DialogTrigger

export interface PopoverProps
  extends Omit<AriaPopoverProps, "className" | "children"> {
  className?: string | undefined
  children?: React.ReactNode
}

function Popover({
  className,
  offset = 8,
  placement = "bottom start",
  children,
  ...props
}: PopoverProps) {
  return (
    <AriaPopover
      offset={offset}
      placement={placement}
      className={({ isEntering, isExiting }) =>
        cn(
          "z-50 origin-(--trigger-anchor-point) rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md outline-hidden",
          isEntering && "animate-in fade-in-0 zoom-in-95 duration-150",
          isExiting && "animate-out fade-out-0 zoom-out-95 duration-150",
          className
        )
      }
      {...props}
    >
      <Dialog className="outline-hidden">{children}</Dialog>
    </AriaPopover>
  )
}

export { OverlayArrow, Popover, PopoverTrigger }

