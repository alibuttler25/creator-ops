"use client";

import { format } from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface Props {
  value: string | null;
  onChange: (iso: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function DueDatePicker({
  value,
  onChange,
  disabled,
  placeholder = "Pick a date",
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const date = value ? new Date(value) : null;
  const time = date ? format(date, "HH:mm") : "17:00";

  function combine(d: Date, t: string): string {
    const parts = t.split(":").map((n) => Number.parseInt(n, 10));
    const hh = parts[0];
    const mm = parts[1];
    const next = new Date(d);
    next.setHours(
      typeof hh === "number" && Number.isFinite(hh) ? hh : 17,
      typeof mm === "number" && Number.isFinite(mm) ? mm : 0,
      0,
      0,
    );
    return next.toISOString();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full justify-start font-normal",
            !date && "text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, "MMM d, yyyy 'at' h:mm a") : placeholder}
          {date ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear due date"
              className="ml-auto inline-flex h-5 w-5 items-center justify-center rounded hover:bg-muted"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onChange(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onChange(null);
                }
              }}
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date ?? undefined}
          onSelect={(d) => {
            if (!d) {
              onChange(null);
              return;
            }
            onChange(combine(d, time));
          }}
          autoFocus
        />
        <div className="flex items-center gap-2 border-t border-border p-3">
          <span className="text-xs text-muted-foreground">Time</span>
          <Input
            type="time"
            value={time}
            onChange={(e) => {
              if (!date) {
                const today = new Date();
                onChange(combine(today, e.target.value));
                return;
              }
              onChange(combine(date, e.target.value));
            }}
            className="h-8 w-32"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
