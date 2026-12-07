import Link from "next/link";
import { redirect } from "next/navigation";

import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

function monthRange(month: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; from?: string; to?: string }>;
}) {
  const restaurant = await requireCurrentRestaurant();
  if (restaurant.role !== "owner") {
    redirect("/dashboard");
  }

  const sp = await searchParams;
  const currentMonth = new Date().toISOString().slice(0, 7);
  const selectedMonth = sp.month ?? (sp.from || sp.to ? "" : currentMonth);
  const mRange = selectedMonth ? monthRange(selectedMonth) : null;

  const fromDate = sp.from || mRange?.from || "";
  const toDate = sp.to || mRange?.to || "";

  const supabase = await createClient();

  let ordersQuery = supabase
    .from("orders")
    .select(
      "id, status, total_amount, customer_id, created_at, order_items(item_name, quantity, unit_price)",
    )
    .eq("restaurant_id", restaurant.restaurantId)
    .order("created_at", { ascending: false })
    .limit(5000);

  let paymentsQuery = supabase
    .from("payments")
    .select("method, amount, status, created_at")
    .eq("restaurant_id", restaurant.restaurantId)
    .eq("status", "paid")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (fromDate) {
    ordersQuery = ordersQuery.gte("created_at", `${fromDate}T00:00:00.000Z`);
    paymentsQuery = paymentsQuery.gte("created_at", `${fromDate}T00:00:00.000Z`);
  }
  if (toDate) {
    ordersQuery = ordersQuery.lte("created_at", `${toDate}T23:59:59.999Z`);
    paymentsQuery = paymentsQuery.lte("created_at", `${toDate}T23:59:59.999Z`);
  }

  const [{ data: orders }, { data: payments }] = await Promise.all([ordersQuery, paymentsQuery]);

  const allOrders = orders ?? [];
  const validOrders = allOrders.filter((o) => o.status !== "cancelled");
  const cancelledOrders = allOrders.filter((o) => o.status === "cancelled");

  const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total_amount), 0);
  const avgOrder = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
  const uniqueCustomers = new Set(validOrders.map((o) => o.customer_id).filter(Boolean)).size;

  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  const dishMap = new Map<string, { qty: number; revenue: number }>();

  for (const o of validOrders) {
    const day = o.created_at.slice(0, 10);
    const prev = dailyMap.get(day) ?? { revenue: 0, orders: 0 };
    prev.revenue += Number(o.total_amount);
    prev.orders += 1;
    dailyMap.set(day, prev);

    const items = (o.order_items as unknown as Array<{ item_name: string; quantity: number; unit_price: number }>) ?? [];
    for (const item of items) {
      const d = dishMap.get(item.item_name) ?? { qty: 0, revenue: 0 };
      d.qty += item.quantity;
      d.revenue += item.quantity * Number(item.unit_price);
      dishMap.set(item.item_name, d);
    }
  }

  const dailyStats = [...dailyMap.entries()].map(([date, val]) => ({ date, ...val }));
  const topDishes = [...dishMap.entries()]
    .map(([name, val]) => ({ name, ...val }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 10);

  const payMap = new Map<string, { amount: number; count: number }>();
  for (const p of payments ?? []) {
    const prev = payMap.get(p.method) ?? { amount: 0, count: 0 };
    prev.amount += Number(p.amount);
    prev.count += 1;
    payMap.set(p.method, prev);
  }
  const paymentStats = [...payMap.entries()].map(([method, val]) => ({ method, ...val }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Analytics (Owner Only)</h1>
          <p className="text-muted-foreground">
            Filter by month or custom date range to track revenue, dishes, and payments.
          </p>
        </div>

        <form method="GET" className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="month" className="text-xs">Month</Label>
            <Input id="month" name="month" type="month" defaultValue={selectedMonth} className="h-9 w-40" />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="from" className="text-xs">From Date</Label>
            <Input id="from" name="from" type="date" defaultValue={sp.from ?? ""} className="h-9 w-36" />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="to" className="text-xs">To Date</Label>
            <Input id="to" name="to" type="date" defaultValue={sp.to ?? ""} className="h-9 w-36" />
          </div>
          <Button type="submit" size="sm">Apply</Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/analytics?month=">All Time</Link>
          </Button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Revenue</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">₹{Math.round(totalRevenue)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Valid Orders</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{validOrders.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Avg Order Value</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">₹{avgOrder}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Unique Customers</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{uniqueCustomers}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Cancelled</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{cancelledOrders.length}</CardContent>
        </Card>
      </div>

      <AnalyticsCharts dailyStats={dailyStats} topDishes={topDishes} paymentStats={paymentStats} />
    </div>
  );
}
