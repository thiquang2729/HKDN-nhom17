import { cn } from "cn"
import type { DateValue } from "@internationalized/date"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import {
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  Heading,
  type CalendarProps as AriaCalendarProps,
} from "react-aria-components"
import { Button } from "@/components/ui/button"

export interface CalendarProps<T extends DateValue>
  extends Omit<AriaCalendarProps<T>, "className"> {
  className?: string | undefined
}

function Calendar<T extends DateValue>({
  className,
  ...props
}: CalendarProps<T>) {
  return (
    <AriaCalendar
      data-slot="calendar"
      className={cn("w-fit select-none", className)}
      {...props}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <Button
          slot="previous"
          variant="ghost"
          size="icon-xs"
          aria-label="Tháng trước"
        >
          <ChevronLeftIcon />
        </Button>
        <Heading className="text-sm font-semibold text-foreground capitalize" />
        <Button
          slot="next"
          variant="ghost"
          size="icon-xs"
          aria-label="Tháng sau"
        >
          <ChevronRightIcon />
        </Button>
      </header>

      <CalendarGrid className="border-collapse">
        <CalendarGridHeader>
          {(day) => (
            <CalendarHeaderCell className="size-8 pb-1 text-center text-xs font-medium text-muted-foreground">
              {day}
            </CalendarHeaderCell>
          )}
        </CalendarGridHeader>
        <CalendarGridBody>
          {(date) => (
            <CalendarCell
              date={date}
              className={({
                isSelected,
                isOutsideMonth,
                isDisabled,
                isUnavailable,
                isToday,
                isFocusVisible,
                isHovered,
              }) =>
                cn(
                  "flex size-8 cursor-pointer items-center justify-center rounded-md text-xs tabular-nums outline-hidden transition-colors",
                  isHovered && !isSelected && !isDisabled && "bg-accent text-accent-foreground",
                  isToday && !isSelected && "border border-border font-semibold text-primary",
                  isSelected && "bg-primary font-medium text-primary-foreground",
                  isOutsideMonth && "text-muted-foreground/50",
                  (isDisabled || isUnavailable) &&
                    "pointer-events-none text-muted-foreground/40 line-through",
                  isFocusVisible && "ring-2 ring-ring ring-offset-1"
                )
              }
            />
          )}
        </CalendarGridBody>
      </CalendarGrid>
    </AriaCalendar>
  )
}

export { Calendar }

