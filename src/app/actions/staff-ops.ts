"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireAnyStaffSession, requireStaffSession } from "@/lib/staff-session";
import { normalizeIndianPhone } from "@/lib/phone";

const KITCHEN_NEXT_STATUS: Record<string, string> = {
  pending: "accepted",
  accepted: "preparing",
  preparing: "ready",
};

export async function advanceOrderStatus(orderId: string) {
  const session = await requireStaffSession("kitchen");
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select("id, status, restaurant_id")
    .eq("id", orderId)
    .eq("restaurant_id", session.restaurantId)
    .single();

  if (!order) return;

  const nextStatus = KITCHEN_NEXT_STATUS[order.status];
  if (!nextStatus) return;

  await admin.from("orders").update({ status: nextStatus }).eq("id", orderId);
  await admin.from("order_status_history").insert({
    order_id: orderId,
    status: nextStatus,
    changed_by_staff_id: session.staffId,
  });

  revalidatePath("/staff/kitchen");
}

/**
 * Kitchen rejects an order (e.g. item out of stock or cannot serve).
 * Recalculates any open bill on the table session and notifies the customer
 * on their live order tracking page.
 */
export async function rejectOrderByKitchen(
  orderId: string,
  reason: string,
): Promise<{ error: string | null }> {
  const session = await requireStaffSession("kitchen");
  const admin = createAdminClient();
  const cleanReason = reason.trim() || "Item unavailable / cancelled by kitchen";

  const { data: order, error } = await admin
    .from("orders")
    .update({ status: "cancelled", special_instructions: cleanReason })
    .eq("id", orderId)
    .eq("restaurant_id", session.restaurantId)
    .in("status", ["pending", "accepted", "preparing"])
    .select("id, table_session_id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!order) return { error: "Order could not be rejected." };

  await admin.from("order_status_history").insert({
    order_id: orderId,
    status: "cancelled",
    changed_by_staff_id: session.staffId,
  });

  if (order.table_session_id) {
    const { data: existingBill } = await admin
      .from("bills")
      .select("id")
      .eq("table_session_id", order.table_session_id)
      .neq("status", "paid")
      .maybeSingle();

    if (existingBill) {
      const { data: activeOrders } = await admin
        .from("orders")
        .select("total_amount")
        .eq("table_session_id", order.table_session_id)
        .neq("status", "cancelled");

      const updatedTotal = (activeOrders ?? []).reduce((sum, o) => sum + o.total_amount, 0);
      await admin.from("bills").update({ total_amount: updatedTotal }).eq("id", existingBill.id);
    }
  }

  revalidatePath("/staff/kitchen");
  revalidatePath("/staff/cashier");
  return { error: null };
}

/**
 * Waiter picks up a ready order and takes it to the table.
 *
 * Kitchen's last step is "ready" — without this the order would sit there
 * forever, since nothing else advances it to "served" (PRD section 22).
 */
export async function markOrderServed(orderId: string) {
  const session = await requireStaffSession("waiter");
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select("id, status, table_session_id")
    .eq("id", orderId)
    .eq("restaurant_id", session.restaurantId)
    .eq("status", "ready")
    .maybeSingle();

  if (!order) return;

  const { data: updated } = await admin
    .from("orders")
    .update({ status: "served" })
    .eq("id", orderId)
    .eq("status", "ready")
    .select("id")
    .maybeSingle();

  if (!updated) {
    revalidatePath("/staff/waiter");
    return;
  }

  await admin.from("order_status_history").insert({
    order_id: orderId,
    status: "served",
    changed_by_staff_id: session.staffId,
  });

  // Reflect it on the floor plan: the table is occupied and eating rather
  // than waiting on the kitchen.
  if (order.table_session_id) {
    const { data: tableSession } = await admin
      .from("table_sessions")
      .select("table_id, status")
      .eq("id", order.table_session_id)
      .maybeSingle();

    if (tableSession?.table_id && tableSession.status === "open") {
      await admin
        .from("restaurant_tables")
        .update({ status: "occupied" })
        .eq("id", tableSession.table_id);
    }
  }

  revalidatePath("/staff/waiter");
}

export async function resolveWaiterRequest(requestId: string) {
  const session = await requireStaffSession("waiter");
  const admin = createAdminClient();

  await admin
    .from("waiter_requests")
    .update({ resolved_at: new Date().toISOString(), resolved_by_staff_id: session.staffId })
    .eq("id", requestId)
    .eq("branch_id", session.branchId ?? "");

  revalidatePath("/staff/waiter");
}

export async function markBillPaid(billId: string, method: "cash" | "upi" | "card") {
  const session = await requireAnyStaffSession(["cashier", "manager"]);
  const admin = createAdminClient();

  const { data: bill } = await admin
    .from("bills")
    .select("id, total_amount, restaurant_id, table_session_id")
    .eq("id", billId)
    .eq("restaurant_id", session.restaurantId)
    .single();

  if (!bill) return;

  const { data: paidBill } = await admin
    .from("bills")
    .update({ status: "paid", closed_at: new Date().toISOString() })
    .eq("id", billId)
    .neq("status", "paid")
    .select("id")
    .maybeSingle();

  if (!paidBill) {
    revalidatePath("/staff/cashier");
    return;
  }

  await admin.from("payments").insert({
    restaurant_id: session.restaurantId,
    bill_id: billId,
    method,
    status: "paid",
    amount: bill.total_amount,
    recorded_by_staff_id: session.staffId,
  });

  if (bill.table_session_id) {
    // Payment is the end of the lifecycle: everything still open on this
    // table session becomes "completed", otherwise orders would linger as
    // served/ready forever and skew the dashboard's pending count.
    const { data: openOrders } = await admin
      .from("orders")
      .select("id")
      .eq("table_session_id", bill.table_session_id)
      .not("status", "in", "(completed,cancelled)");

    if (openOrders && openOrders.length > 0) {
      const ids = openOrders.map((o) => o.id);
      await admin.from("orders").update({ status: "completed" }).in("id", ids);
      await admin.from("order_status_history").insert(
        ids.map((id) => ({
          order_id: id,
          status: "completed",
          changed_by_staff_id: session.staffId,
        })),
      );
    }

    const { data: tableSession } = await admin
      .from("table_sessions")
      .select("table_id, customer_id, restaurant_tables(label)")
      .eq("id", bill.table_session_id)
      .maybeSingle();

    await admin
      .from("table_sessions")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", bill.table_session_id);

    // Free the table; rotate PIN for restaurant tables, but keep Hotel Room PINs
    // intact for multi-day stays until Reception manually resets at checkout.
    if (tableSession?.table_id) {
      const label = (tableSession.restaurant_tables as unknown as { label: string } | null)?.label ?? "";
      const isRoom = label.toLowerCase().startsWith("room");
      if (isRoom) {
        await admin
          .from("restaurant_tables")
          .update({ status: "available" })
          .eq("id", tableSession.table_id);
      } else {
        const nextPin = String(Math.floor(1000 + Math.random() * 9000));
        await admin
          .from("restaurant_tables")
          .update({ status: "available", table_pin: nextPin })
          .eq("id", tableSession.table_id);
      }
    }

    // Credit +1 loyalty stamp if bill meets restaurant minimum order.
    let customerId = tableSession?.customer_id ?? null;
    if (!customerId) {
      const { data: latestOrder } = await admin
        .from("orders")
        .select("customer_id")
        .eq("table_session_id", bill.table_session_id)
        .not("customer_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      customerId = latestOrder?.customer_id ?? null;
    }

    if (customerId) {
      const { data: rest } = await admin
        .from("restaurants")
        .select("loyalty_min_order")
        .eq("id", session.restaurantId)
        .maybeSingle();
      const minOrder = rest?.loyalty_min_order ?? 200;
      if (bill.total_amount >= minOrder) {
        const { data: existingLp } = await admin
          .from("loyalty_points")
          .select("id, points")
          .eq("restaurant_id", session.restaurantId)
          .eq("customer_id", customerId)
          .maybeSingle();
        if (existingLp) {
          await admin
            .from("loyalty_points")
            .update({ points: existingLp.points + 1 })
            .eq("id", existingLp.id);
        } else {
          await admin.from("loyalty_points").insert({
            restaurant_id: session.restaurantId,
            customer_id: customerId,
            points: 1,
          });
        }
      }
    }
  }

  revalidatePath("/staff/cashier");
  revalidatePath("/staff/waiter");
}

/**
 * Lets a Waiter or Cashier fix a customer's mistyped phone number or name
 * on an active table session.
 */
export async function updateSessionCustomer(
  tableSessionId: string,
  name: string,
  rawPhone: string,
): Promise<{ error: string | null }> {
  const session = await requireAnyStaffSession(["waiter", "cashier", "manager"]);
  const phone = normalizeIndianPhone(rawPhone);
  if (!phone) {
    return { error: "Enter a valid 10-digit mobile number." };
  }

  const admin = createAdminClient();
  const { data: customer, error: cErr } = await admin
    .from("customers")
    .upsert(
      {
        restaurant_id: session.restaurantId,
        phone,
        name: name.trim() || null,
      },
      { onConflict: "restaurant_id,phone" },
    )
    .select("id")
    .single();

  if (cErr || !customer) {
    return { error: cErr?.message ?? "Could not save customer." };
  }

  await admin
    .from("table_sessions")
    .update({ customer_id: customer.id })
    .eq("id", tableSessionId);

  await admin
    .from("orders")
    .update({ customer_id: customer.id })
    .eq("table_session_id", tableSessionId);

  revalidatePath("/staff/waiter");
  revalidatePath("/staff/cashier");
  return { error: null };
}

/**
 * Cashier redeems a full loyalty stamp card (deducts required stamps).
 */
export async function redeemCustomerStamps(customerId: string): Promise<{ error: string | null }> {
  const session = await requireAnyStaffSession(["cashier", "manager"]);
  const admin = createAdminClient();

  const [{ data: rest }, { data: lp }] = await Promise.all([
    admin
      .from("restaurants")
      .select("loyalty_stamps_required")
      .eq("id", session.restaurantId)
      .maybeSingle(),
    admin
      .from("loyalty_points")
      .select("id, points")
      .eq("restaurant_id", session.restaurantId)
      .eq("customer_id", customerId)
      .maybeSingle(),
  ]);

  const required = rest?.loyalty_stamps_required ?? 5;
  if (!lp || lp.points < required) {
    return { error: `Customer needs ${required} stamps to redeem.` };
  }

  await admin
    .from("loyalty_points")
    .update({ points: lp.points - required })
    .eq("id", lp.id);

  revalidatePath("/staff/cashier");
  return { error: null };
}

/**
 * Cashier generates a bill for any active table session (even if the customer
 * walked to the counter without tapping "Request Bill").
 */
export async function generateBillForSession(tableSessionId: string): Promise<{ error: string | null }> {
  const session = await requireAnyStaffSession(["cashier", "manager"]);
  const admin = createAdminClient();

  const { data: ts } = await admin
    .from("table_sessions")
    .select("id, table_id, restaurant_tables!inner(branch_id, branches!inner(restaurant_id))")
    .eq("id", tableSessionId)
    .neq("status", "closed")
    .maybeSingle();

  if (!ts) return { error: "Active table session not found." };

  const tableInfo = ts.restaurant_tables as unknown as {
    branch_id: string;
    branches: { restaurant_id: string };
  };
  if (tableInfo.branches.restaurant_id !== session.restaurantId) {
    return { error: "Unauthorized." };
  }

  const { data: orders } = await admin
    .from("orders")
    .select("total_amount")
    .eq("table_session_id", tableSessionId)
    .neq("status", "cancelled");

  const totalAmount = (orders ?? []).reduce((sum, o) => sum + o.total_amount, 0);

  const { data: existingBill } = await admin
    .from("bills")
    .select("id")
    .eq("table_session_id", tableSessionId)
    .neq("status", "paid")
    .maybeSingle();

  if (existingBill) {
    await admin
      .from("bills")
      .update({ status: "requested", total_amount: totalAmount })
      .eq("id", existingBill.id);
  } else {
    await admin.from("bills").insert({
      restaurant_id: session.restaurantId,
      branch_id: tableInfo.branch_id,
      table_session_id: tableSessionId,
      status: "requested",
      total_amount: totalAmount,
    });
  }

  await admin.from("table_sessions").update({ status: "bill_requested" }).eq("id", tableSessionId);
  await admin.from("restaurant_tables").update({ status: "bill_requested" }).eq("id", ts.table_id);

  revalidatePath("/staff/cashier");
  revalidatePath("/staff/waiter");
  return { error: null };
}

/**
 * Waiter or Cashier rotates a table's 4-digit PIN manually anytime.
 */
export async function resetTablePin(tableId: string): Promise<{ error: string | null }> {
  const session = await requireAnyStaffSession(["waiter", "cashier", "manager"]);
  const admin = createAdminClient();

  const { data: table } = await admin
    .from("restaurant_tables")
    .select("id, branches!inner(restaurant_id)")
    .eq("id", tableId)
    .maybeSingle();

  if (!table) return { error: "Table not found." };
  const branchInfo = table.branches as unknown as { restaurant_id: string };
  if (branchInfo.restaurant_id !== session.restaurantId) {
    return { error: "Unauthorized." };
  }

  const nextPin = String(Math.floor(1000 + Math.random() * 9000));
  await admin.from("restaurant_tables").update({ table_pin: nextPin }).eq("id", tableId);

  revalidatePath("/staff/waiter");
  revalidatePath("/staff/cashier");
  revalidatePath("/staff/manager");
  revalidatePath("/dashboard/tables");
  return { error: null };
}

/**
 * Manager toggles a menu item's In Stock / Sold Out status from /staff/manager.
 */
export async function toggleMenuItemByManager(itemId: string, isAvailable: boolean) {
  const session = await requireStaffSession("manager");
  const admin = createAdminClient();
  await admin
    .from("menu_items")
    .update({ is_available: isAvailable })
    .eq("id", itemId)
    .eq("restaurant_id", session.restaurantId);
  revalidateTag("menu", "max");
  revalidatePath("/staff/manager");
  revalidatePath("/dashboard/menu");
}

export type StaffOrderLine = {
  itemId: string;
  variantId: string | null;
  quantity: number;
};

/**
 * Waiter or Manager places an order directly on behalf of a customer
 * (e.g. guests who prefer not to order on their own phone). Bypasses Table PIN.
 */
export async function placeStaffOrder(input: {
  tableId: string;
  customerName?: string;
  customerPhone?: string;
  lines: StaffOrderLine[];
}): Promise<{ orderNumber: number } | { error: string }> {
  const session = await requireAnyStaffSession(["waiter", "manager"]);
  if (!input.tableId) return { error: "Select a table, room, or Parcel." };
  if (!input.lines || input.lines.length === 0) return { error: "Add at least one item." };

  const admin = createAdminClient();

  const { data: table } = await admin
    .from("restaurant_tables")
    .select("id, branch_id, branches!inner(restaurant_id)")
    .eq("id", input.tableId)
    .maybeSingle();

  if (!table) return { error: "Table not found." };
  const branchInfo = table.branches as unknown as { restaurant_id: string };
  if (branchInfo.restaurant_id !== session.restaurantId) {
    return { error: "Unauthorized." };
  }

  const { data: restaurant } = await admin
    .from("restaurants")
    .select("tax_percent, service_charge_percent")
    .eq("id", session.restaurantId)
    .single();

  const itemIds = [...new Set(input.lines.map((l) => l.itemId))];
  const { data: items } = await admin
    .from("menu_items")
    .select("id, name, base_price, is_available, menu_variants(id, name, price)")
    .in("id", itemIds)
    .eq("restaurant_id", session.restaurantId);

  const itemsById = new Map((items ?? []).map((i) => [i.id, i]));
  const resolvedLines: Array<{
    itemId: string;
    itemName: string;
    variantId: string | null;
    variantName: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }> = [];

  for (const line of input.lines) {
    const item = itemsById.get(line.itemId);
    if (!item) return { error: "Selected item not found." };
    if (!item.is_available) return { error: `${item.name} is currently Sold Out.` };
    let unitPrice = item.base_price;
    let variantName: string | null = null;
    if (line.variantId) {
      const v = item.menu_variants.find((mv) => mv.id === line.variantId);
      if (!v) return { error: "Invalid variant." };
      unitPrice = v.price;
      variantName = v.name;
    }
    resolvedLines.push({
      itemId: item.id,
      itemName: item.name,
      variantId: line.variantId,
      variantName,
      unitPrice,
      quantity: line.quantity,
      lineTotal: unitPrice * line.quantity,
    });
  }

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const subtotal = resolvedLines.reduce((s, l) => s + l.lineTotal, 0);
  const taxAmount = round2(subtotal * ((restaurant?.tax_percent ?? 0) / 100));
  const serviceChargeAmount = round2(subtotal * ((restaurant?.service_charge_percent ?? 0) / 100));
  const totalAmount = round2(subtotal + taxAmount + serviceChargeAmount);

  const trimmedName = input.customerName?.trim() ?? "";
  const phone = normalizeIndianPhone(input.customerPhone ?? "");
  if (!trimmedName || !phone) {
    return { error: "Guest name and valid 10-digit phone number are required." };
  }

  const { data: customer } = await admin
    .from("customers")
    .upsert(
      {
        restaurant_id: session.restaurantId,
        phone,
        name: trimmedName,
      },
      { onConflict: "restaurant_id,phone" },
    )
    .select("id")
    .single();
  const customerId: string | null = customer?.id ?? null;

  const { data: openSession } = await admin
    .from("table_sessions")
    .select("id, customer_id")
    .eq("table_id", table.id)
    .in("status", ["open", "bill_requested"])
    .order("opened_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let tableSessionId = openSession?.id ?? null;
  if (!tableSessionId) {
    const { data: newSession } = await admin
      .from("table_sessions")
      .insert({ table_id: table.id, customer_id: customerId })
      .select("id")
      .single();
    tableSessionId = newSession?.id ?? null;
  } else if (customerId && !openSession?.customer_id) {
    await admin
      .from("table_sessions")
      .update({ customer_id: customerId })
      .eq("id", tableSessionId);
  }

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .insert({
      restaurant_id: session.restaurantId,
      branch_id: table.branch_id,
      table_session_id: tableSessionId,
      customer_id: customerId,
      subtotal: round2(subtotal),
      discount_amount: 0,
      tax_amount: taxAmount,
      service_charge_amount: serviceChargeAmount,
      total_amount: totalAmount,
    })
    .select("id, order_number")
    .single();

  if (orderErr || !order) return { error: orderErr?.message ?? "Could not place order." };

  await admin.from("order_items").insert(
    resolvedLines.map((l) => ({
      order_id: order.id,
      item_id: l.itemId,
      variant_id: l.variantId,
      item_name: l.itemName,
      variant_name: l.variantName,
      unit_price: l.unitPrice,
      quantity: l.quantity,
      addon_selection: [],
    })),
  );

  await admin.from("order_status_history").insert({
    order_id: order.id,
    status: "pending",
    changed_by_staff_id: session.staffId,
  });

  if (tableSessionId) {
    const { data: existingBill } = await admin
      .from("bills")
      .select("id")
      .eq("table_session_id", tableSessionId)
      .neq("status", "paid")
      .maybeSingle();
    if (existingBill) {
      const { data: sessionOrders } = await admin
        .from("orders")
        .select("total_amount")
        .eq("table_session_id", tableSessionId)
        .neq("status", "cancelled");
      const updatedTotal = (sessionOrders ?? []).reduce((sum, o) => sum + o.total_amount, 0);
      await admin.from("bills").update({ total_amount: updatedTotal }).eq("id", existingBill.id);
    }
  }

  await admin.from("restaurant_tables").update({ status: "order_pending" }).eq("id", table.id);

  revalidatePath("/staff/kitchen");
  revalidatePath("/staff/waiter");
  revalidatePath("/staff/cashier");
  revalidatePath("/staff/manager");
  return { orderNumber: order.order_number };
}

/**
 * Cashier adjusts an unpaid bill's total amount (e.g. manual discount or correction).
 */
export async function editBillAmount(billId: string, newTotal: number): Promise<{ error: string | null }> {
  const session = await requireAnyStaffSession(["cashier", "manager"]);
  if (!Number.isFinite(newTotal) || newTotal < 0) {
    return { error: "Enter a valid non-negative amount." };
  }

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from("bills")
    .update({ total_amount: Math.round(newTotal * 100) / 100 })
    .eq("id", billId)
    .eq("restaurant_id", session.restaurantId)
    .neq("status", "paid")
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!updated) return { error: "Unpaid bill not found." };

  revalidatePath("/staff/cashier");
  return { error: null };
}
