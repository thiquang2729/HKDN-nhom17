import * as React from "react"
import {
  getLocalTimeZone,
  parseDate,
  today,
  type CalendarDate,
} from "@internationalized/date"
import { cn } from "cn"
import { Calendar as CalendarIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverTrigger } from "@/components/ui/popover"

interface DateTimePickerProps {
  id?: string | undefined
  timeId?: string | undefined
  value: string
  onChange: (nextValue: string) => void
  disabled?: boolean | undefined
  className?: string | undefined
}

function splitDateTimeValue(value: string): {
  calendarDate: CalendarDate | null
  datePart: string
  timePart: string
} {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/)
  if (!match) {
    const fallback = today(getLocalTimeZone())
    return {
      calendarDate: fallback,
      datePart: fallback.toString(),
      timePart: "09:00",
    }
  }
  const datePart = match[1] ?? today(getLocalTimeZone()).toString()
  const timePart = match[2] ?? "09:00"
  try {
    return {
      calendarDate: parseDate(datePart),
      datePart,
      timePart,
    }
  } catch {
    const fallback = today(getLocalTimeZone())
    return {
      calendarDate: fallback,
      datePart: fallback.toString(),
      timePart,
    }
  }
}

export function DateTimePicker({
  id,
  timeId,
  value,
  onChange,
  disabled = false,
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const { calendarDate, datePart, timePart } = React.useMemo(
    () => splitDateTimeValue(value),
    [value]
  )

  const formattedDate = React.useMemo(() => {
    if (!calendarDate) return "Chọn ngày"
    return calendarDate
      .toDate(getLocalTimeZone())
      .toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
  }, [calendarDate])

  const handleDateChange = (nextDate: CalendarDate | null) => {
    if (!nextDate) return
    onChange(`${nextDate.toString()}T${timePart}`)
    setOpen(false)
  }

  const handleTimeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = event.target.value || "00:00"
    onChange(`${datePart}T${nextTime}`)
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!calendarDate}
          className="h-9 min-w-0 flex-1 justify-between bg-card px-3 font-normal text-foreground tabular-nums data-[empty=true]:text-muted-foreground"
        >
          <span className="truncate">{formattedDate}</span>
          <CalendarIcon data-icon="inline-end" className="size-4 text-muted-foreground" />
        </Button>
        <Popover className="w-auto p-3" placement="bottom start">
          <Calendar
            aria-label="Chọn ngày ghi nhận"
            value={calendarDate}
            onChange={handleDateChange}
          />
        </Popover>
      </PopoverTrigger>

      <Input
        id={timeId}
        type="time"
        step={60}
        aria-label="Giờ ghi nhận"
        disabled={disabled}
        value={timePart}
        onChange={handleTimeChange}
        className="w-[8.75rem] shrink-0 bg-card px-2.5 tabular-nums"
      />
    </div>
  )
}
