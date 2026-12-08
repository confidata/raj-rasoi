import QRCode from "qrcode";

import { AutoRefresh } from "@/components/auto-refresh";
import { DateRangeBar } from "@/components/date-range-bar";
import {
  CashierWorkspace,
  type CashierRequest,
  type UnbilledSession,
} from "@/components/staff/cashier-workspace";
import { StaffAlertBanner } from "@/components/staff/staff-alert-banner";
import { type WorkspaceTable } from "@/components/staff/waiter-workspace";
import { Button } from "@/components/ui/button";
import { resolveDateRange } from "@/lib/date-range";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaffSession } from "@/lib/staff-session";
import { staffLogout } from "@/app/actions/staff-auth";
import { buildUpiUri } from "@/lib/upi";

export default async function CashierPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const range = resolveDateRange({ from, to });
  const session = await requireStaffSession("cashier");
  const admin = createAdminClient();

  let openQuery = admin
    .from("bills")
    .select(
      "id, status, total_amount, table_session_id, table_sessions(id, customer_id, customers(id, name, phone), restaurant_tables(label, table_pin), orders(id, status, order_items(item_name, variant_name, quantity, unit_price)))",
    )
    .neq("status", "paid")
    .eq("restaurant_id", session.restaurantId)
    .order("created_at", { ascending: false });

  let paidQuery = admin
    .from("bills")
    .select(
      "id, status, total_amount, table_session_id, table_sessions(id, customer_id, customers(id, name, phone), restaurant_tables(label, table_pin), orders(id, status, order_items(item_name, variant_name, quantity, unit_price)))",
    )
    .eq("status", "paid")
    .eq("restaurant_id", session.restaurantId)
    .gte("closed_at", range.fromIso)
    .lte("closed_at", range.toIso)
    .order("closed_at", { ascending: false })
    .limit(100);

  let sessionsQuery = admin
    .from("table_sessions")
    .select(
      "id, status, table_id, customer_id, customers(name, phone), restaurant_tables!inner(id, label, table_pin, pin_required, branch_id, branches!inner(restaurant_id)), orders(id, total_amount, status)",
    )
    .eq("restaurant_tables.branches.restaurant_id", session.restaurantId)
    .neq("status", "closed")
    .order("opened_at", { ascending: false });

  let requestsQuery = admin
    .from("waiter_requests")
    .select(
      "id, type, note, resolved_at, created_at, restaurant_tables!inner(label, branches!inner(restaurant_id)), staff(name)",
    )
    .eq("restaurant_tables.branches.restaurant_id", session.restaurantId)
    .gte("created_at", range.fromIso)
    .lte("created_at", range.toIso)
    .order("created_at", { ascending: false })
    .limit(100);

  let tablesQuery = admin
    .from("restaurant_tables")
    .select(
      "id, label, status, updated_at, table_pin, pin_required, branches!inner(restaurant_id), table_sessions(id, status, customers(name, phone))",
    )
    .eq("branches.restaurant_id", session.restaurantId)
    .order("updated_at", { ascending: false });

  if (session.branchId) {
    openQuery = openQuery.eq("branch_id", session.branchId);
    paidQuery = paidQuery.eq("branch_id", session.branchId);
    sessionsQuery = sessionsQuery.eq("restaurant_tables.branch_id", session.branchId);
    requestsQuery = requestsQuery.eq("branch_id", session.branchId);
    tablesQuery = tablesQuery.eq("branch_id", session.branchId);
  }

  const [{ data: openBills }, { data: paidBills }, { data: activeSessions }, { data: recentRequests }, { data: tables }, { data: restaurant }, { data: lpRows }] =
    await Promise.all([
      openQuery,
      paidQuery,
      sessionsQuery,
      requestsQuery,
      tablesQuery,
      admin
        .from("restaurants")
        .select(
          "name, upi_id, upi_display_name, google_review_url, loyalty_stamps_required, loyalty_reward_text",
        )
        .eq("id", session.restaurantId)
        .maybeSingle(),
      admin
        .from("loyalty_points")
        .select("customer_id, points")
        .eq("restaurant_id", session.restaurantId),
    ]);

  const sortedTables: WorkspaceTable[] = [...(tables ?? [])]
    .sort((a, b) => {
      const aActive = a.status !== "available" ? 0 : 1;
      const bActive = b.status !== "available" ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return a.label.localeCompare(b.label, undefined, { numeric: true });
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

  const openBillSessionIds = new Set(
    (openBills ?? []).map((b) => b.table_session_id).filter(Boolean),
  );

  const unbilledSessions: UnbilledSession[] = (activeSessions ?? [])
    .filter((s) => !openBillSessionIds.has(s.id))
    .map((s) => {
      const table = s.restaurant_tables as unknown as {
        id: string;
        label: string;
        table_pin: string | null;
        pin_required: boolean;
      };
      const customer = s.customers as unknown as { name: string | null; phone: string | null } | null;
      const orders = (s.orders as unknown as Array<{ total_amount: number; status: string }>) ?? [];
      const runningTotal = orders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + o.total_amount, 0);

      return {
        id: s.id,
        tableId: table.id,
        tableLabel: table.label,
        tablePin: table.table_pin,
        pinRequired: table.pin_required,
        runningTotal,
        customerName: customer?.name ?? null,
        customerPhone: customer?.phone ?? null,
      };
    });

  const formattedRequests: CashierRequest[] = (recentRequests ?? []).map((req) => ({
    id: req.id,
    tableLabel: (req.restaurant_tables as unknown as { label: string } | null)?.label ?? "—",
    text: req.note || req.type.replace("_", " "),
    resolvedAt: req.resolved_at,
    resolvedBy: (req.staff as unknown as { name: string } | null)?.name ?? null,
  }));

  const stampsByCustomer = new Map<string, number>(
    (lpRows ?? []).map((row) => [row.customer_id, row.points]),
  );

  const stampsRequired = restaurant?.loyalty_stamps_required ?? 5;
  const rewardText = restaurant?.loyalty_reward_text ?? "₹100 Off on your next order";

  async function buildCard(bill: NonNullable<typeof openBills>[number]) {
    const ts = bill.table_sessions as unknown as {
      id: string;
      customer_id: string | null;
      customers: { id: string; name: string | null; phone: string | null } | null;
      restaurant_tables: { label: string; table_pin: string | null } | null;
      orders: Array<{
        id: string;
        status: string;
        order_items: Array<{
          item_name: string;
          variant_name: string | null;
          quantity: number;
          unit_price: number;
        }>;
      }> | null;
    } | null;

    const unservedCount = (ts?.orders ?? []).filter((o) =>
      ["pending", "accepted", "preparing", "ready"].includes(o.status),
    ).length;
    const billItems = (ts?.orders ?? [])
      .filter((o) => o.status !== "cancelled")
      .flatMap((o) => o.order_items ?? []);

    const tableLabel = ts?.restaurant_tables?.label ?? "—";
    const tablePin = ts?.restaurant_tables?.table_pin ?? null;
    const customerId = ts?.customer_id ?? ts?.customers?.id ?? null;
    const customerName = ts?.customers?.name ?? null;
    const customerPhone = ts?.customers?.phone ?? null;
    const stamps = customerId ? (stampsByCustomer.get(customerId) ?? 0) : 0;

    let upiQrDataUrl: string | null = null;
    if (bill.status !== "paid" && restaurant?.upi_id) {
      const uri = buildUpiUri({
        upiId: restaurant.upi_id,
        payeeName: restaurant.upi_display_name || restaurant.name,
        amount: bill.total_amount,
        note: tableLabel,
      });
      upiQrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 320 });
    }

    let whatsappUrl: string | null = null;
    if (customerPhone) {
      const lines = [
        `Thank you for dining with *${restaurant?.name ?? "us"}*!`,
        `${tableLabel} · Total Bill: *₹${bill.total_amount}*`,
        `Your Loyalty Stamps: *${stamps} / ${stampsRequired}*`,
        restaurant?.google_review_url
          ? `We'd love your feedback! Please leave us a Google Review: ${restaurant.google_review_url}`
          : "We hope to see you again soon!",
      ];
      whatsappUrl = `https://wa.me/91${customerPhone}?text=${encodeURIComponent(lines.join("\n\n"))}`;
    }

    return {
      id: bill.id,
      status: bill.status,
      total_amount: bill.total_amount,
      restaurantName: restaurant?.name ?? "Raj Rasoi Pure Veg Restaurant",
      tableLabel,
      tablePin,
      tableSessionId: ts?.id ?? bill.table_session_id ?? null,
      unservedCount,
      items: billItems,
      customerId,
      customerName,
      customerPhone,
      stamps,
      stampsRequired,
      rewardText,
      whatsappUrl,
      upiQrDataUrl,
    };
  }

  const [openCards, paidCards] = await Promise.all([
    Promise.all((openBills ?? []).map(buildCard)),
    Promise.all((paidBills ?? []).map(buildCard)),
  ]);

  return (
    <div className="flex min-h-screen flex-col gap-6 bg-muted/20 p-4 sm:p-6">
      <AutoRefresh intervalMs={5000} />
      <StaffAlertBanner count={openCards.length} message="New bill request waiting at Cashier!" />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Cashier</h1>
          <p className="text-muted-foreground">{session.name}</p>
        </div>
        <form action={staffLogout}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      </div>

      <DateRangeBar
        basePath="/staff/cashier"
        fromDate={range.fromDate}
        toDate={range.toDate}
        isToday={range.isToday}
        label="Paid & Requests date"
      />

      <CashierWorkspace
        openCards={openCards}
        paidCards={paidCards}
        unbilledSessions={unbilledSessions}
        recentRequests={formattedRequests}
        tables={sortedTables}
      />
    </div>
  );
}
