import { AutoRefresh } from "@/components/auto-refresh";
import { DateRangeBar } from "@/components/date-range-bar";
import { ReadyOrderCard } from "@/components/staff/ready-order-card";
import { StaffAlertBanner } from "@/components/staff/staff-alert-banner";
import { WaiterRequestCard } from "@/components/staff/waiter-request-card";
import { WaiterWorkspace, type WorkspaceTable } from "@/components/staff/waiter-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolveDateRange } from "@/lib/date-range";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaffSession } from "@/lib/staff-session";
import { staffLogout } from "@/app/actions/staff-auth";

export default async function WaiterPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const range = resolveDateRange({ from, to });
  const session = await requireStaffSession("waiter");
  const admin = createAdminClient();

  let requestQuery = admin
    .from("waiter_requests")
    .select("id, type, note, restaurant_tables(label)")
    .is("resolved_at", null)
    .order("created_at", { ascending: false });

  let readyQuery = admin
    .from("orders")
    .select(
      "id, order_number, order_items(id, item_name, variant_name, quantity), table_sessions(restaurant_tables(label))",
    )
    .eq("restaurant_id", session.restaurantId)
    .eq("status", "ready")
    .order("updated_at", { ascending: false });

  let servedQuery = admin
    .from("orders")
    .select(
      "id, order_number, updated_at, table_sessions(restaurant_tables(label)), order_status_history(status, staff(name))",
    )
    .eq("restaurant_id", session.restaurantId)
    .eq("status", "served")
    .gte("updated_at", range.fromIso)
    .lte("updated_at", range.toIso)
    .order("updated_at", { ascending: false })
    .limit(30);

  let tablesQuery = admin
    .from("restaurant_tables")
    .select(
      "id, label, status, updated_at, table_pin, pin_required, branches!inner(restaurant_id), table_sessions(id, status, customers(name, phone))",
    )
    .eq("branches.restaurant_id", session.restaurantId)
    .order("updated_at", { ascending: false });

  if (session.branchId) {
    requestQuery = requestQuery.eq("branch_id", session.branchId);
    readyQuery = readyQuery.eq("branch_id", session.branchId);
    servedQuery = servedQuery.eq("branch_id", session.branchId);
    tablesQuery = tablesQuery.eq("branch_id", session.branchId);
  }

  const [{ data: requests }, { data: readyOrders }, { data: servedOrders }, { data: tables }, { data: menuItems }] =
    await Promise.all([
      requestQuery,
      readyQuery,
      servedQuery,
      tablesQuery,
      admin
        .from("menu_items")
        .select("id, name, base_price, is_available, menu_variants(id, name, price)")
        .eq("restaurant_id", session.restaurantId)
        .order("sort_order"),
    ]);

  const posItems = (menuItems ?? []).map((i) => ({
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

  const alertCount = (readyOrders?.length ?? 0) + (requests?.length ?? 0);
  const latestReq = requests?.[0];
  const latestReqTable = (latestReq?.restaurant_tables as unknown as { label: string } | null)?.label;
  const latestReqLabel = latestReq?.note || latestReq?.type?.replace("_", " ");
  const alertMessage = latestReq
    ? `New request: ${latestReqTable ?? "Table"} — ${latestReqLabel}`
    : "New order ready to serve!";

  return (
    <div className="flex min-h-screen flex-col gap-8 bg-muted/20 p-4 sm:p-6">
      <AutoRefresh intervalMs={4000} />
      <StaffAlertBanner count={alertCount} message={alertMessage} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Waiter</h1>
          <p className="text-muted-foreground">{session.name}</p>
        </div>
        <form action={staffLogout}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">
          Ready to serve
          {readyOrders && readyOrders.length > 0 ? ` (${readyOrders.length})` : ""}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(readyOrders ?? []).map((order) => (
            <ReadyOrderCard
              key={order.id}
              order={{
                id: order.id,
                order_number: order.order_number,
                order_items: order.order_items,
                tableLabel:
                  (order.table_sessions as unknown as { restaurant_tables: { label: string } } | null)
                    ?.restaurant_tables.label ?? null,
              }}
            />
          ))}
          {(!readyOrders || readyOrders.length === 0) && (
            <p className="text-sm text-muted-foreground">
              Nothing ready right now. Orders appear here the moment the kitchen marks them ready.
            </p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">
          Table requests
          {requests && requests.length > 0 ? ` (${requests.length})` : ""}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(requests ?? []).map((request) => (
            <WaiterRequestCard
              key={request.id}
              request={{
                id: request.id,
                type: request.type,
                note: request.note,
                tableLabel: (request.restaurant_tables as unknown as { label: string } | null)?.label ?? "—",
              }}
            />
          ))}
          {(!requests || requests.length === 0) && (
            <p className="text-sm text-muted-foreground">No open requests.</p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-medium">Recently Served (Claimed)</h2>
          <DateRangeBar
            basePath="/staff/waiter"
            fromDate={range.fromDate}
            toDate={range.toDate}
            isToday={range.isToday}
            label="Served date"
          />
        </div>
        {servedOrders && servedOrders.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {servedOrders.map((order) => {
              const tableLabel =
                (order.table_sessions as unknown as { restaurant_tables: { label: string } } | null)
                  ?.restaurant_tables.label ?? "—";
              const servedHist = (
                (order.order_status_history as unknown as Array<{
                  status: string;
                  staff: { name: string } | null;
                }>) ?? []
              ).find((h) => h.status === "served");
              return (
                <div
                  key={order.id}
                  className="flex items-center justify-between rounded-md border bg-background px-3 py-2 text-xs"
                >
                  <span>
                    Order #{order.order_number} · <strong>{tableLabel}</strong>
                  </span>
                  <Badge variant="outline">
                    Served by {servedHist?.staff?.name ?? "Waiter"}
                  </Badge>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No served orders in this date range.</p>
        )}
      </section>

      <WaiterWorkspace tables={sortedTables} posItems={posItems} />
    </div>
  );
}
