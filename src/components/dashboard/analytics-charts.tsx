"use client";

import { useMemo, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type DailyStat = {
  date: string;
  revenue: number;
  orders: number;
};

export type DishStat = {
  name: string;
  qty: number;
  revenue: number;
};

export type PaymentStat = {
  method: string;
  amount: number;
  count: number;
};

export function AnalyticsCharts({
  dailyStats,
  topDishes,
  paymentStats,
}: {
  dailyStats: DailyStat[];
  topDishes: DishStat[];
  paymentStats: PaymentStat[];
}) {
  const [dailySort, setDailySort] = useState<"date_desc" | "date_asc" | "rev_desc" | "orders_desc">(
    "date_asc",
  );
  const [dishSort, setDishSort] = useState<"qty_desc" | "rev_desc">("qty_desc");

  const sortedDaily = useMemo(() => {
    const copy = [...dailyStats];
    if (dailySort === "date_desc") copy.sort((a, b) => b.date.localeCompare(a.date));
    else if (dailySort === "date_asc") copy.sort((a, b) => a.date.localeCompare(b.date));
    else if (dailySort === "rev_desc") copy.sort((a, b) => b.revenue - a.revenue);
    else if (dailySort === "orders_desc") copy.sort((a, b) => b.orders - a.orders);
    return copy;
  }, [dailyStats, dailySort]);

  const sortedDishes = useMemo(() => {
    const copy = [...topDishes];
    if (dishSort === "rev_desc") copy.sort((a, b) => b.revenue - a.revenue);
    else copy.sort((a, b) => b.qty - a.qty);
    return copy;
  }, [topDishes, dishSort]);

  const maxRev = Math.max(1, ...sortedDaily.map((d) => d.revenue));
  const maxDishQty = Math.max(1, ...sortedDishes.map((d) => d.qty));
  const maxDishRev = Math.max(1, ...sortedDishes.map((d) => d.revenue));
  const totalPayments = Math.max(
    1,
    paymentStats.reduce((sum, p) => sum + p.amount, 0),
  );

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Daily Revenue & Orders</CardTitle>
          <select
            value={dailySort}
            onChange={(e) => setDailySort(e.target.value as typeof dailySort)}
            aria-label="Sort daily chart"
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
          >
            <option value="date_asc">Sort: Date Oldest → Newest</option>
            <option value="date_desc">Sort: Date Newest → Oldest</option>
            <option value="rev_desc">Sort: Highest Revenue</option>
            <option value="orders_desc">Sort: Most Orders</option>
          </select>
        </CardHeader>
        <CardContent>
          {sortedDaily.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders in this date range.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {sortedDaily.map((d) => {
                const pct = Math.max(4, Math.round((d.revenue / maxRev) * 100));
                return (
                  <div key={d.date} className="flex items-center gap-3 text-xs">
                    <span className="w-24 shrink-0 font-mono text-muted-foreground">{d.date}</span>
                    <div className="flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-5 rounded-full bg-brand transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-32 shrink-0 text-right font-medium">
                      ₹{Math.round(d.revenue)} · {d.orders} ord
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Top 10 Best-Selling Dishes</CardTitle>
            <select
              value={dishSort}
              onChange={(e) => setDishSort(e.target.value as typeof dishSort)}
              aria-label="Sort top dishes"
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="qty_desc">Sort: Most Sold</option>
              <option value="rev_desc">Sort: Highest Revenue</option>
            </select>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {sortedDishes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No dishes ordered in this period.</p>
            ) : (
              sortedDishes.map((dish) => {
                const pct =
                  dishSort === "rev_desc"
                    ? Math.max(5, Math.round((dish.revenue / maxDishRev) * 100))
                    : Math.max(5, Math.round((dish.qty / maxDishQty) * 100));
                return (
                  <div key={dish.name} className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="truncate font-medium">{dish.name}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {dish.qty} sold · ₹{Math.round(dish.revenue)}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Methods</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {paymentStats.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments recorded in this period.</p>
            ) : (
              paymentStats.map((p) => {
                const pct = Math.round((p.amount / totalPayments) * 100);
                return (
                  <div key={p.method} className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium uppercase">{p.method}</span>
                      <span className="text-muted-foreground">
                        ₹{Math.round(p.amount)} ({pct}%) · {p.count} bills
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
