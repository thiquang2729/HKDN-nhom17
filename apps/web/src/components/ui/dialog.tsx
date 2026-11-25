import * as React from "react"
import { cn } from "cn"
import { XIcon } from "lucide-react"
import {
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
  Text,
} from "react-aria-components"
import { Button } from "@/components/ui/button"

const DialogTrigger = AriaDialogTrigger

const DialogPortalContainerContext = React.createContext<HTMLElement | null>(null)

function useDialogPortalContainer() {
  return React.useContext(DialogPortalContainerContext)
}

export interface DialogProps
  extends Omit<React.ComponentProps<typeof AriaDialog>, "className" | "children"> {
  open?: boolean | undefined
  isOpen?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  isDismissable?: boolean | undefined
  showCloseButton?: boolean | undefined
  className?: string | undefined
  children?: React.ReactNode | ((opts: { close: () => void }) => React.ReactNode)
}

function Dialog({
  open,
  isOpen,
  defaultOpen,
  onOpenChange,
  isDismissable = true,
  showCloseButton = true,
  className,
  children,
  ...props
}: DialogProps) {
  const controlledOpen = isOpen ?? open
  const isControlled = controlledOpen !== undefined
  const [portalContainer, setPortalContainer] = React.useState<HTMLDivElement | null>(
    null
  )

  const modalContent = (
    <ModalOverlay
      isDismissable={isDismissable}
      shouldCloseOnInteractOutside={(element) => {
        if (
          element.closest(
            '[data-radix-popper-content-wrapper], [data-slot="select-content"], [data-slot="popover-content"]'
          )
        ) {
          return false
        }
        return true
      }}
      className={({ isEntering, isExiting }) =>
        cn(
          "fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4",
          isEntering && "animate-in fade-in-0 duration-150",
          isExiting && "animate-out fade-out-0 duration-150"
        )
      }
    >
      <Modal
        className={({ isEntering, isExiting }) =>
          cn(
            "no-scrollbar relative z-50 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card text-card-foreground shadow-lg outline-hidden",
            isEntering && "animate-in zoom-in-95 fade-in-0 duration-150",
            isExiting && "animate-out zoom-out-95 fade-out-0 duration-150",
            className
          )
        }
      >
        <AriaDialog
          data-slot="dialog"
          className="relative grid gap-4 p-6 outline-hidden"
          {...props}
        >
          {(renderProps) => (
            <DialogPortalContainerContext.Provider value={portalContainer}>
              {typeof children === "function" ? children(renderProps) : children}
              <div ref={setPortalContainer} data-slot="dialog-portal-container" />
              {showCloseButton && (
                <Button
                  slot="close"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Đóng hộp thoại"
                  className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
                >
                  <XIcon />
                  <span className="sr-only">Đóng</span>
                </Button>
              )}
            </DialogPortalContainerContext.Provider>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  )

  if (isControlled || defaultOpen !== undefined) {
    return (
      <AriaDialogTrigger
        {...(controlledOpen !== undefined ? { isOpen: controlledOpen } : {})}
        {...(defaultOpen !== undefined ? { defaultOpen } : {})}
        {...(onOpenChange !== undefined ? { onOpenChange } : {})}
      >
        {modalContent}
      </AriaDialogTrigger>
    )
  }

  return modalContent
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pr-6 text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof Heading>) {
  return (
    <Heading
      slot="title"
      data-slot="dialog-title"
      className={cn("text-lg leading-snug font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      slot="description"
      elementType="p"
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  useDialogPortalContainer,
}
