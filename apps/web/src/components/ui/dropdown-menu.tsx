import * as React from "react"
import { cn } from "cn"
import { CheckIcon, ChevronRightIcon } from "lucide-react"
import {
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
  SubmenuTrigger,
  type MenuItemProps,
  type MenuProps,
  type PopoverProps,
} from "react-aria-components"

const DropdownMenuTrigger = MenuTrigger

interface DropdownMenuProps<T extends object>
  extends Omit<MenuProps<T>, "className"> {
  className?: string | undefined
  popoverClassName?: string | undefined
  placement?: PopoverProps["placement"] | undefined
  offset?: number | undefined
}

function DropdownMenu<T extends object>({
  className,
  popoverClassName,
  placement = "bottom end",
  offset = 6,
  ...props
}: DropdownMenuProps<T>) {
  return (
    <Popover
      placement={placement}
      offset={offset}
      className={({ isEntering, isExiting }) =>
        cn(
          "z-50 min-w-44 origin-(--trigger-anchor-point) overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md outline-hidden",
          isEntering && "animate-in fade-in-0 zoom-in-95 duration-100",
          isExiting && "animate-out fade-out-0 zoom-out-95 duration-100",
          popoverClassName
        )
      }
    >
      <Menu
        data-slot="dropdown-menu"
        className={cn("max-h-[75vh] overflow-x-hidden overflow-y-auto outline-hidden", className)}
        {...props}
      />
    </Popover>
  )
}

const DropdownMenuGroup = MenuSection
const DropdownMenuRadioGroup = MenuSection

function DropdownMenuLabel({
  className,
  inset = false,
  ...props
}: React.ComponentProps<typeof Header> & { inset?: boolean | undefined }) {
  return (
    <Header
      data-slot="dropdown-menu-label"
      className={cn(
        "px-2 py-1.5 text-xs font-semibold text-muted-foreground",
        inset && "pl-7",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuItem<T extends object>({
  className,
  variant = "default",
  inset = false,
  children,
  ...props
}: Omit<MenuItemProps<T>, "className" | "children"> & {
  className?: string | undefined
  variant?: "default" | "destructive" | undefined
  inset?: boolean | undefined
  children?: React.ReactNode
}) {
  return (
    <MenuItem
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={({ isFocused, isDisabled, selectionMode, isSelected, hasSubmenu }) =>
        cn(
          "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none transition-colors",
          inset && "pl-7",
          isFocused &&
            (variant === "destructive"
              ? "bg-destructive/10 text-destructive"
              : "bg-accent text-accent-foreground"),
          variant === "destructive" && !isFocused && "text-destructive",
          isDisabled && "pointer-events-none opacity-50",
          "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          selectionMode !== "none" && isSelected && "font-medium",
          hasSubmenu && "justify-between",
          className
        )
      }
      {...props}
    >
      {({ isSelected, selectionMode, hasSubmenu }) => (
        <>
          {selectionMode !== "none" && (
            <span className="inline-flex size-4 shrink-0 items-center justify-center">
              {isSelected && <CheckIcon className="size-3.5" />}
            </span>
          )}
          {children}
          {hasSubmenu && <ChevronRightIcon className="ml-auto size-4" />}
        </>
      )}
    </MenuItem>
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

const DropdownMenuSub = SubmenuTrigger
const DropdownMenuSubTrigger = DropdownMenuItem
const DropdownMenuSubContent = DropdownMenu

export {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}

