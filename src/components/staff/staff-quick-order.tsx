"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Search, ShoppingBag } from "lucide-react";

import { placeStaffOrder } from "@/app/actions/staff-ops";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type StaffMenuItem = {
  id: string;
  name: string;
  base_price: number;
  is_available: boolean;
  variants: Array<{ id: string; name: string; price: number }>;
};

export type StaffTableOption = {
  id: string;
  label: string;
  activeSession?: {
    customerName: string | null;
    customerPhone: string | null;
  } | null;
};

type CartEntry = {
  key: string;
  itemId: string;
  variantId: string | null;
  name: string;
  price: number;
  quantity: number;
};

export function StaffQuickOrder({
  tables,
  items,
}: {
  tables: StaffTableOption[];
  items: StaffMenuItem[];
}) {
  const router = useRouter();
  const initialTable = tables[0];
  const [tableId, setTableId] = useState(initialTable?.id ?? "");
  const [customerName, setCustomerName] = useState(initialTable?.activeSession?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialTable?.activeSession?.customerPhone ?? "");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedTable = tables.find((t) => t.id === tableId);

  function handleTableChange(nextTableId: string) {
    setTableId(nextTableId);
    setMessage(null);
    const nextTable = tables.find((t) => t.id === nextTableId);
    if (nextTable?.activeSession) {
      setCustomerName(nextTable.activeSession.customerName ?? "");
      setCustomerPhone(nextTable.activeSession.customerPhone ?? "");
    } else {
      setCustomerName("");
      setCustomerPhone("");
    }
  }

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const available = items.filter((i) => i.is_available);
    if (!q) return available.slice(0, 15);
    return available.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 20);
  }, [items, query]);

  function addEntry(item: StaffMenuItem, variant?: { id: string; name: string; price: number }) {
    const key = `${item.id}:${variant?.id ?? "base"}`;
    const price = variant ? variant.price : item.base_price;
    const name = variant ? `${item.name} (${variant.name})` : item.name;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { key, itemId: item.id, variantId: variant?.id ?? null, name, price, quantity: 1 }];
    });
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  }

  const total = cart.reduce((s, c) => s + c.price * c.quantity, 0);

  function handleSubmit() {
    setMessage(null);
    const trimmedName = customerName.trim();
    const digitsPhone = customerPhone.replace(/\D/g, "");
    if (!trimmedName) {
      setMessage({ type: "err", text: "Guest name is required." });
      return;
    }
    if (digitsPhone.length < 10) {
      setMessage({ type: "err", text: "Valid 10-digit WhatsApp phone number is required." });
      return;
    }

    startTransition(async () => {
      const res = await placeStaffOrder({
        tableId,
        customerName: trimmedName,
        customerPhone: customerPhone.trim(),
        lines: cart.map((c) => ({ itemId: c.itemId, variantId: c.variantId, quantity: c.quantity })),
      });
      if ("error" in res) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      setCart([]);
      setMessage({ type: "ok", text: `Order #${res.orderNumber} sent to Kitchen!` });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShoppingBag className="size-4" />
          Take Order for Customer (Staff POS)
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staffTableSelect">Table / Room / Parcel</Label>
            <select
              id="staffTableSelect"
              value={tableId}
              onChange={(e) => handleTableChange(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                  {t.activeSession?.customerName ? ` (${t.activeSession.customerName})` : ""}
                </option>
              ))}
            </select>
            {selectedTable?.activeSession?.customerName ? (
              <p className="text-[11px] font-medium text-green-700 dark:text-green-400">
                Active guest loaded — no need to re-enter.
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staffCustName">Customer Name *</Label>
            <Input
              id="staffCustName"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Guest full name"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staffCustPhone">WhatsApp Phone (10 digits) *</Label>
            <Input
              id="staffCustPhone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="10-digit mobile"
              inputMode="tel"
              required
            />
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search menu items (e.g. Dosa, Paneer, 020)…"
            className="pl-9"
          />
        </div>

        <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
          {filteredItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">₹{item.base_price}</p>
              </div>
              {item.variants.length > 0 ? (
                <div className="flex gap-1">
                  {item.variants.map((v) => (
                    <Button
                      key={v.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addEntry(item, v)}
                      className="h-7 px-2 text-xs"
                    >
                      + {v.name} (₹{v.price})
                    </Button>
                  ))}
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addEntry(item)}
                  className="h-7 px-2 text-xs"
                >
                  <Plus className="size-3.5" />
                  Add
                </Button>
              )}
            </div>
          ))}
        </div>

        {cart.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
            {cart.map((c) => (
              <div key={c.key} className="flex items-center justify-between text-sm">
                <span className="flex-1 truncate">{c.name}</span>
                <div className="flex items-center gap-2">
                  <Button type="button" size="icon" variant="outline" className="size-6" onClick={() => updateQty(c.key, -1)}>
                    <Minus className="size-3" />
                  </Button>
                  <span className="w-5 text-center text-xs">{c.quantity}</span>
                  <Button type="button" size="icon" variant="outline" className="size-6" onClick={() => updateQty(c.key, 1)}>
                    <Plus className="size-3" />
                  </Button>
                  <span className="w-14 text-right font-medium">₹{c.price * c.quantity}</span>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between border-t pt-2 font-semibold">
              <span>Total</span>
              <span>₹{total}</span>
            </div>
            <Button type="button" disabled={isPending} onClick={handleSubmit} className="w-full">
              {isPending ? "Sending to Kitchen…" : "Place Order for Customer"}
            </Button>
          </div>
        ) : null}

        {message ? (
          <p className={`text-sm ${message.type === "ok" ? "text-brand font-medium" : "text-destructive"}`}>
            {message.text}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
