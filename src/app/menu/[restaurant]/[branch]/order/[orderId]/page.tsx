import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { OrderStatusStepper } from "@/components/menu/order-status-stepper";
import { QuickServiceButtons } from "@/components/menu/quick-service-buttons";
import { RequestBillButton } from "@/components/menu/request-bill-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function OrderTrackingPage(
  props: PageProps<"/menu/[restaurant]/[branch]/order/[orderId]">,
) {
  const { restaurant: restaurantSlug, branch: branchSlug, orderId } = await props.params;
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select(
      `id, order_number, status, special_instructions, subtotal, discount_amount, tax_amount, service_charge_amount, total_amount, created_at, table_session_id, branch_id,
       restaurants!inner(name, slug), branches!inner(id, name, slug),
       table_sessions(id, status, restaurant_tables(id, label)),
       order_items(id, item_name, variant_name, unit_price, quantity, addon_selection)`,
    )
    .eq("id", orderId)
    .maybeSingle();

  const restaurant = order?.restaurants as unknown as { name: string; slug: string } | undefined;
  const branch = order?.branches as unknown as { id: string; name: string; slug: string } | undefined;
  const ts = order?.table_sessions as unknown as {
    id: string;
    status: string;
    restaurant_tables: { id: string; label: string } | null;
  } | null;

  if (!order || restaurant?.slug !== restaurantSlug || branch?.slug !== branchSlug) {
    notFound();
  }

  let sessionOrders: Array<{
    id: string;
    order_number: number;
    status: string;
    total_amount: number;
    order_items: Array<{ id: string; item_name: string; variant_name: string | null; unit_price: number; quantity: number }>;
  }> = [];

  if (order.table_session_id) {
    const { data: allSessionOrders } = await admin
      .from("orders")
      .select(
        "id, order_number, status, total_amount, order_items(id, item_name, variant_name, unit_price, quantity)",
      )
      .eq("table_session_id", order.table_session_id)
      .neq("status", "cancelled")
      .order("created_at");
    sessionOrders = allSessionOrders ?? [];
  }

  const sessionGrandTotal = sessionOrders.reduce((sum, o) => sum + o.total_amount, 0);
  const tableId = ts?.restaurant_tables?.id ?? null;
  const tableLabel = ts?.restaurant_tables?.label ?? null;
  const reorderHref = tableId
    ? `/menu/${restaurantSlug}/${branchSlug}/${tableId}`
    : `/`;
  const isFinal = ["served", "completed", "cancelled"].includes(order.status);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 p-4 pb-16">
      {!isFinal && <AutoRefresh intervalMs={4000} />}

      <div className="pt-6 text-center">
        <p className="text-sm text-muted-foreground">{restaurant?.name}</p>
        <h1 className="text-2xl font-semibold">Order #{order.order_number}</h1>
        <div className="mt-2 flex items-center justify-center gap-2">
          {tableLabel ? <Badge variant="outline">{tableLabel}</Badge> : null}
          <Badge className="capitalize">{order.status}</Badge>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild className="flex-1">
          <Link href={reorderHref}>
            <Plus className="size-4" />
            Order More Items
          </Link>
        </Button>
        {tableId && ts?.status !== "closed" && !tableLabel?.toLowerCase().startsWith("room") ? (
          <div className="flex-1">
            <RequestBillButton
              branchId={branch.id}
              tableId={tableId}
              alreadyRequested={ts?.status === "bill_requested"}
            />
          </div>
        ) : null}
      </div>

      {tableId && ts?.status !== "closed" ? (
        <QuickServiceButtons
          branchId={branch.id}
          tableId={tableId}
          isRoom={Boolean(tableLabel?.toLowerCase().startsWith("room"))}
        />
      ) : null}

      {order.status === "cancelled" ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">Order Cancelled by Kitchen</p>
          <p className="mt-1">{order.special_instructions || "An item in your order is currently unavailable."}</p>
        </div>
      ) : (
        <div className="rounded-lg border p-4">
          <OrderStatusStepper status={order.status} />
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="font-medium">This Order (#{order.order_number})</h2>
        {order.order_items.map((item) => (
          <div key={item.id} className="flex justify-between text-sm">
            <span>
              {item.item_name}
              {item.variant_name ? ` (${item.variant_name})` : ""} × {item.quantity}
            </span>
            <span>₹{item.unit_price * item.quantity}</span>
          </div>
        ))}

        <div className="mt-2 flex flex-col gap-1 border-t pt-2 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>₹{order.subtotal}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between text-brand">
              <span>Discount</span>
              <span>−₹{order.discount_amount}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Tax</span>
            <span>₹{order.tax_amount}</span>
          </div>
          <div className="flex justify-between">
            <span>Service charge</span>
            <span>₹{order.service_charge_amount}</span>
          </div>
          <div className="flex justify-between font-medium">
            <span>Order Total</span>
            <span>₹{order.total_amount}</span>
          </div>
        </div>
      </div>

      {sessionOrders.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Full Table Bill ({tableLabel ?? "Session"})</h2>
            <span className="text-lg font-semibold">₹{sessionGrandTotal}</span>
          </div>
          <div className="flex flex-col gap-2 border-t pt-2">
            {sessionOrders.map((so) => (
              <div key={so.id} className="flex flex-col gap-1 border-b pb-2 text-sm last:border-0 last:pb-0">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Order #{so.order_number} · <span className="capitalize">{so.status}</span></span>
                  <span className="font-medium text-foreground">₹{so.total_amount}</span>
                </div>
                {so.order_items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      {item.item_name}
                      {item.variant_name ? ` (${item.variant_name})` : ""} × {item.quantity}
                    </span>
                    <span>₹{item.unit_price * item.quantity}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
