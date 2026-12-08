"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AnalyticsFilterBarProps {
  today: string;
  currentMonth: string;
  selectedMonth: string;
  fromDate: string;
  toDate: string;
  isAllTime: boolean;
}

export function AnalyticsFilterBar({
  today,
  currentMonth,
  selectedMonth,
  fromDate,
  toDate,
  isAllTime,
}: AnalyticsFilterBarProps) {
  const router = useRouter();
  const [month, setMonth] = useState(selectedMonth);
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);

  const isToday = !isAllTime && !selectedMonth && fromDate === today && toDate === today;

  function applyMonth(nextMonth: string) {
    setMonth(nextMonth);
    setFrom("");
    setTo("");
    if (nextMonth) {
      router.push(`/dashboard/analytics?month=${encodeURIComponent(nextMonth)}`);
    }
  }

  function applyDateRange(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (!from && !to) {
      router.push("/dashboard/analytics");
      return;
    }
    setMonth("");
    router.push(`/dashboard/analytics?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <Label htmlFor="analyticsMonth" className="text-xs">
          Month
        </Label>
        <Input
          id="analyticsMonth"
          type="month"
          value={month}
          onChange={(e) => applyMonth(e.target.value)}
          className="h-9 w-40"
        />
      </div>

      <form onSubmit={applyDateRange} className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="analyticsFrom" className="text-xs">
            From Date
          </Label>
          <Input
            id="analyticsFrom"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-9 w-36"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="analyticsTo" className="text-xs">
            To Date
          </Label>
          <Input
            id="analyticsTo"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-9 w-36"
          />
        </div>
        <Button type="submit" size="sm">
          Apply
        </Button>
      </form>

      <Button
        type="button"
        variant={isToday ? "default" : "outline"}
        size="sm"
        onClick={() => {
          setMonth("");
          setFrom(today);
          setTo(today);
          router.push("/dashboard/analytics");
        }}
      >
        Today
      </Button>
      <Button
        type="button"
        variant={selectedMonth === currentMonth ? "default" : "outline"}
        size="sm"
        onClick={() => applyMonth(currentMonth)}
      >
        This Month
      </Button>
      <Button
        type="button"
        variant={isAllTime ? "default" : "outline"}
        size="sm"
        onClick={() => {
          setMonth("");
          setFrom("");
          setTo("");
          router.push("/dashboard/analytics?all=1");
        }}
      >
        All Time
      </Button>
    </div>
  );
}
