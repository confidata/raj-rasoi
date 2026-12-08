import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DateRangeBarProps {
  basePath: string;
  fromDate: string;
  toDate: string;
  isToday: boolean;
  label?: string;
}

/**
 * Compact GET-form date-range filter that defaults to Today and lets staff/owners
 * inspect any historical day or range without loading all-time records.
 */
export function DateRangeBar({
  basePath,
  fromDate,
  toDate,
  isToday,
  label = "History range",
}: DateRangeBarProps) {
  return (
    <form
      method="GET"
      action={basePath}
      className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm"
    >
      <span className="text-xs font-medium text-muted-foreground">{label}:</span>
      <div className="flex items-center gap-1.5">
        <Input
          type="date"
          name="from"
          defaultValue={fromDate}
          aria-label="From date"
          className="h-8 w-auto text-xs"
        />
        <span className="text-xs text-muted-foreground">to</span>
        <Input
          type="date"
          name="to"
          defaultValue={toDate}
          aria-label="To date"
          className="h-8 w-auto text-xs"
        />
      </div>
      <Button type="submit" size="sm" variant="secondary" className="h-8 px-3 text-xs">
        Apply
      </Button>
      {!isToday && (
        <Button asChild size="sm" variant="outline" className="h-8 px-3 text-xs">
          <Link href={basePath}>Today</Link>
        </Button>
      )}
      <span className="ml-auto text-xs text-muted-foreground">
        {isToday ? "Showing Today" : `${fromDate} to ${toDate}`}
      </span>
    </form>
  );
}
