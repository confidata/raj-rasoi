import Link from "next/link";

import { AutoRefresh } from "@/components/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string; month?: string; from?: string; to?: string; sort?: string; all?: string }>;
}) {
  const { phone, month, from, to, sort, all } = await searchParams;
  const phoneFilter = (phone ?? "").replace(/\D/g, "");
  const sortOrder = sort === "oldest" ? "oldest" : sort === "amount_desc" ? "amount_desc" : "newest";
  const today = new Date().toISOString().slice(0, 10);
  const showAll = all === "1" || Boolean(phoneFilter);

  let fromDate = from ?? "";
  let toDate = to ?? "";
  if (!fromDate && !toDate && month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-").map(Number);
    fromDate = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
    toDate = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  } else if (!fromDate && !toDate && !month && !showAll) {
    fromDate = today;
    toDate = today;
  }

  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, status, total_amount, created_at, branches(name), customers(name, phone), table_sessions(restaurant_tables(label))",
    )
    .eq("restaurant_id", restaurant.restaurantId)
    .limit(200);

  if (fromDate) query = query.gte("created_at", `${fromDate}T00:00:00.000Z`);
  if (toDate) query = query.lte("created_at", `${toDate}T23:59:59.999Z`);

  if (sortOrder === "oldest") {
    query = query.order("created_at", { ascending: true });
  } else if (sortOrder === "amount_desc") {
    query = query.order("total_amount", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data: orders } = await query;

  const filteredOrders = (orders ?? []).filter((order) => {
    if (!phoneFilter) return true;
    const customer = order.customers as unknown as { phone: string | null } | null;
    return (customer?.phone ?? "").includes(phoneFilter);
  });

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh intervalMs={5000} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Orders & Customer History</h1>
          <p className="text-muted-foreground">
            Filter by phone number, month, or date range, and sort by date or amount.
          </p>
        </div>

        <form method="GET" className="flex flex-wrap items-center gap-2">
          <Input
            name="phone"
            defaultValue={phone ?? ""}
            placeholder="Phone number…"
            className="h-9 w-36"
          />
          <Input
            name="month"
            type="month"
            defaultValue={month ?? ""}
            aria-label="Filter by month"
            className="h-9 w-36"
          />
          <Input
            name="from"
            type="date"
            defaultValue={fromDate}
            aria-label="From date"
            className="h-9 w-36"
          />
          <Input
            name="to"
            type="date"
            defaultValue={toDate}
            aria-label="To date"
            className="h-9 w-36"
          />
          <select
            name="sort"
            defaultValue={sortOrder}
            aria-label="Sort orders"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
          </select>
          <Button type="submit" size="sm">
            Apply
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/orders?all=1">All Time</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/orders">Today</Link>
          </Button>
        </form>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {phoneFilter
              ? `Orders for "${phoneFilter}" (${filteredOrders.length})`
              : `Orders (${filteredOrders.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {filteredOrders.map((order) => {
            const customer = order.customers as unknown as { name: string | null; phone: string | null } | null;
            const tableLabel =
              (order.table_sessions as unknown as { restaurant_tables: { label: string } | null } | null)
                ?.restaurant_tables?.label ?? null;

            return (
              <div key={order.id} className="flex items-center justify-between border-b py-2.5 last:border-0">
                <div>
                  <p className="font-medium">
                    Order #{order.order_number}
                    {tableLabel ? ` · ${tableLabel}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {customer?.name || "Guest"}
                    {customer?.phone ? ` · +91 ${customer.phone}` : ""}
                    {" · "}
                    {new Date(order.created_at).toLocaleString()}
                    {" · "}
                    {(order.branches as unknown as { name: string } | null)?.name}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">₹{order.total_amount}</span>
                  <Badge className="capitalize">{order.status}</Badge>
                </div>
              </div>
            );
          })}
          {filteredOrders.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {phoneFilter || fromDate || toDate
                ? "No orders found for the selected filters."
                : "No orders yet. Orders placed from the customer QR menu will appear here."}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
