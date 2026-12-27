import { useState } from 'react';
import { format, isValid, parse } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

function parseIsoDate(iso?: string | null): Date | undefined {
  if (!iso) return undefined;
  const parsed = parse(iso, 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? parsed : undefined;
}

function formatIsoDate(date?: Date): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'yyyy-MM-dd');
}

interface DatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled = false,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIsoDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'w-full justify-start text-left font-normal',
            !selected && 'text-muted-foreground',
            className
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {selected ? format(selected, 'MMM d, yyyy') : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(day) => {
            if (day) {
              onChange(formatIsoDate(day));
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (startIso: string, endIso: string) => void;
  placeholder?: string;
  className?: string;
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
  placeholder = 'Select coverage period',
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const from = parseIsoDate(startDate);
  const to = parseIsoDate(endDate);
  const range: DateRange | undefined = from ? { from, to } : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            'w-full justify-start text-left font-normal',
            !from && 'text-muted-foreground',
            className
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {from
              ? to
                ? `${format(from, 'MMM d, yyyy')} – ${format(to, 'MMM d, yyyy')}`
                : format(from, 'MMM d, yyyy')
              : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={range}
          defaultMonth={from}
          onSelect={(next) => {
            const nextStart = formatIsoDate(next?.from);
            const nextEnd = formatIsoDate(next?.to || next?.from);
            onChange(nextStart, nextEnd);
            if (next?.from && next?.to && next.from.getTime() !== next.to.getTime()) {
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
