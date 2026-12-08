import Link from "next/link";

import { AutoRefresh } from "@/components/auto-refresh";
import { DateRangeBar } from "@/components/date-range-bar";
import { ManagerMenuList } from "@/components/staff/manager-menu-list";
import { StaffAlertBanner } from "@/components/staff/staff-alert-banner";
import { WaiterWorkspace, type WorkspaceTable } from "@/components/staff/waiter-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { resolveDateRange } from "@/lib/date-range";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaffSession } from "@/lib/staff-session";
import { staffLogout } from "@/app/actions/staff-auth";

export default async function ManagerStaffPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const range = resolveDateRange({ from, to });
  const session = await requireStaffSession("manager");
  const admin = createAdminClient();

  const [{ data: items }, { data: tables }, { data: kitchenOrders }, { data: requests }, { data: bills }] =
    await Promise.all([
      admin
        .from("menu_items")
        .select("id, name, base_price, is_available, menu_categories(name), menu_variants(id, name, price)")
        .eq("restaurant_id", session.restaurantId)
        .order("sort_order"),
      admin
        .from("restaurant_tables")
        .select(
          "id, label, status, updated_at, table_pin, pin_required, branches!inner(restaurant_id), table_sessions(id, status, customers(name, phone))",
        )
        .eq("branches.restaurant_id", session.restaurantId)
        .order("updated_at", { ascending: false }),
      admin
        .from("orders")
        .select("id, order_number, status, total_amount, created_at, table_sessions(restaurant_tables(label))")
        .eq("restaurant_id", session.restaurantId)
        .in("status", ["pending", "accepted", "preparing", "ready"])
        .order("created_at", { ascending: true }),
      admin
        .from("waiter_requests")
        .select(
          "id, type, note, resolved_at, restaurant_tables!inner(label, branches!inner(restaurant_id)), staff(name)",
        )
        .eq("restaurant_tables.branches.restaurant_id", session.restaurantId)
        .or(`resolved_at.is.null,and(created_at.gte.${range.fromIso},created_at.lte.${range.toIso})`)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("bills")
        .select("id, status, total_amount, table_sessions(restaurant_tables(label))")
        .eq("restaurant_id", session.restaurantId)
        .or(`status.in.(open,requested),and(created_at.gte.${range.fromIso},created_at.lte.${range.toIso})`)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  const flatItems = (items ?? []).map((i) => ({
    id: i.id,
    name: i.name,
    base_price: i.base_price,
    is_available: i.is_available,
    categoryName: (i.menu_categories as unknown as { name: string } | null)?.name ?? "Menu",
  }));

  const posItems = (items ?? []).map((i) => ({
    id: i.id,
    name: i.name,
    base_price: i.base_price,
    is_available: i.is_available,
    variants: i.menu_variants ?? [],
  }));

  const sortedTables: WorkspaceTable[] = [...(tables ?? [])]
    .sort((a, b) => {
      const aActive = a.status !== "available" ? 0 : 1;
      const bActive = b.status !== "available" ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    })
    .map((table) => {
      const active = (
        (table.table_sessions as unknown as Array<{
          id: string;
          status: string;
          customers: { name: string | null; phone: string | null } | null;
        }>) ?? []
      ).find((s) => s.status !== "closed");
      return {
        id: table.id,
        label: table.label,
        status: table.status,
        table_pin: table.table_pin,
        pin_required: table.pin_required,
        activeSession: active
          ? {
              id: active.id,
              customerName: active.customers?.name ?? null,
              customerPhone: active.customers?.phone ?? null,
            }
          : null,
      };
    });

  const kitchenLive = kitchenOrders ?? [];
  const liveCustomersCount = sortedTables.filter((t) => t.status !== "available").length;
  const openRequestsCount = (requests ?? []).filter((r) => !r.resolved_at).length;

  return (
    <div className="flex min-h-screen flex-col gap-6 bg-muted/20 p-4 sm:p-6">
      <AutoRefresh intervalMs={4000} />
      <StaffAlertBanner
        count={liveCustomersCount + kitchenLive.length + openRequestsCount}
        message="Live activity update: customer, kitchen, or request!"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Manager Hub</h1>
          <p className="text-muted-foreground">
            {session.name} · {liveCustomersCount} live table/room · {kitchenLive.length} in kitchen
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">Full Dashboard</Link>
          </Button>
          <form action={staffLogout}>
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>

      <DateRangeBar
        basePath="/staff/manager"
        fromDate={range.fromDate}
        toDate={range.toDate}
        isToday={range.isToday}
        label="Resolved & Paid history"
      />

      {/* Live Operations Feed: Kitchen, Waiter Requests, Cashier Bills */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live Kitchen ({kitchenLive.length})</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {kitchenLive.map((order) => (
              <div key={order.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
                <span>
                  <strong>
                    {(order.table_sessions as unknown as { restaurant_tables: { label: string } } | null)
                      ?.restaurant_tables.label ?? "General"}
                  </strong>{" "}
                  · #{order.order_number}
                </span>
                <Badge variant={order.status === "pending" ? "destructive" : "outline"} className="capitalize">
                  {order.status}
                </Badge>
              </div>
            ))}
            {kitchenLive.length === 0 && (
              <p className="text-xs text-muted-foreground">Kitchen queue is clear.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Waiter & Customer Requests</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(requests ?? []).map((req) => {
              const tLabel = (req.restaurant_tables as unknown as { label: string } | null)?.label ?? "—";
              const resolvedBy = (req.staff as unknown as { name: string } | null)?.name ?? null;
              return (
                <div key={req.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
                  <span className="truncate pr-2 capitalize">
                    <strong>{tLabel}:</strong> {req.note || req.type.replace("_", " ")}
                  </span>
                  <Badge variant={req.resolved_at ? "outline" : "destructive"}>
                    {req.resolved_at ? resolvedBy ?? "Resolved" : "Pending"}
                  </Badge>
                </div>
              );
            })}
            {(!requests || requests.length === 0) && (
              <p className="text-xs text-muted-foreground">No recent requests.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cashier Bills Feed</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(bills ?? []).map((bill) => {
              const tLabel =
                (bill.table_sessions as unknown as { restaurant_tables: { label: string } } | null)
                  ?.restaurant_tables.label ?? "—";
              return (
                <div key={bill.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
                  <span>
                    <strong>{tLabel}</strong> · ₹{bill.total_amount}
                  </span>
                  <Badge variant={bill.status === "paid" ? "brand" : "destructive"} className="capitalize">
                    {bill.status}
                  </Badge>
                </div>
              );
            })}
            {(!bills || bills.length === 0) && (
              <p className="text-xs text-muted-foreground">No bills yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <WaiterWorkspace tables={sortedTables} posItems={posItems} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Menu Availability (In Stock / Sold Out)</CardTitle>
        </CardHeader>
        <CardContent>
          <ManagerMenuList items={flatItems} />
        </CardContent>
      </Card>
    </div>
  );
}
