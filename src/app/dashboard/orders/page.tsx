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
  searchParams: Promise<{ phone?: string }>;
}) {
  const { phone } = await searchParams;
  const phoneFilter = (phone ?? "").replace(/\D/g, "");
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_amount, created_at, branches(name), customers(name, phone), table_sessions(restaurant_tables(label))",
    )
    .eq("restaurant_id", restaurant.restaurantId)
    .order("created_at", { ascending: false })
    .limit(100);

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
          <p className="text-muted-foreground">Live orders and search by customer phone number.</p>
        </div>

        <form method="GET" className="flex items-center gap-2">
          <Input
            name="phone"
            defaultValue={phone ?? ""}
            placeholder="Search phone number…"
            className="w-52"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
          {phoneFilter ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/orders">Clear</Link>
            </Button>
          ) : null}
        </form>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {phoneFilter ? `Orders for "${phoneFilter}" (${filteredOrders.length})` : `Recent orders (${filteredOrders.length})`}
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
              {phoneFilter
                ? "No orders found for that phone number."
                : "No orders yet. Orders placed from the customer QR menu will appear here."}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
