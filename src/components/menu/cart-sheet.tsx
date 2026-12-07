"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { getCustomerLoyalty, placeOrder } from "@/app/actions/orders";
import { useCart } from "@/components/menu/cart-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lineTotal } from "@/lib/cart-types";

const CUSTOMER_STORAGE_KEY = "rajrasoi_customer_info";

export function CartSheet({
  open,
  onOpenChange,
  pinRequired = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pinRequired?: boolean;
}) {
  const { lines, updateQuantity, removeLine, subtotal, clear, restaurantSlug, branchSlug, tableId } = useCart();
  const router = useRouter();

  const [couponCode, setCouponCode] = useState("");
  const [customerName, setCustomerName] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = sessionStorage.getItem(CUSTOMER_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as { name?: string }).name ?? "" : "";
    } catch {
      return "";
    }
  });
  const [customerPhone, setCustomerPhone] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = sessionStorage.getItem(CUSTOMER_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as { phone?: string }).phone ?? "" : "";
    } catch {
      return "";
    }
  });
  const [tablePin, setTablePin] = useState(() => {
    if (typeof window === "undefined" || !tableId) return "";
    try {
      return sessionStorage.getItem(`rajrasoi_pin_${tableId}`) ?? "";
    } catch {
      return "";
    }
  });
  const [loyalty, setLoyalty] = useState<{
    stamps: number;
    required: number;
    rewardText: string;
    minOrder: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasValidPhone = customerPhone.replace(/\D/g, "").length >= 10;
  const visibleLoyalty = hasValidPhone ? loyalty : null;

  useEffect(() => {
    if (!hasValidPhone) return;
    let cancelled = false;
    getCustomerLoyalty(restaurantSlug, customerPhone).then((res) => {
      if (!cancelled) setLoyalty(res);
    });
    return () => {
      cancelled = true;
    };
  }, [customerPhone, hasValidPhone, restaurantSlug]);

  function handlePlaceOrder() {
    setError(null);
    if (!customerName.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (customerPhone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit WhatsApp / mobile number.");
      return;
    }
    if (tableId && pinRequired && !/^\d{4}$/.test(tablePin.trim())) {
      setError("Please enter the 4-digit Table PIN shown on your table.");
      return;
    }

    try {
      sessionStorage.setItem(
        CUSTOMER_STORAGE_KEY,
        JSON.stringify({ name: customerName.trim(), phone: customerPhone.trim() }),
      );
      if (tableId && tablePin.trim()) {
        sessionStorage.setItem(`rajrasoi_pin_${tableId}`, tablePin.trim());
      }
    } catch {
      // ignore storage errors
    }

    startTransition(async () => {
      const result = await placeOrder({
        restaurantSlug,
        branchSlug,
        tableId,
        tablePin: tablePin.trim() || undefined,
        lines: lines.map((l) => ({
          itemId: l.itemId,
          variantId: l.variantId,
          addonIds: l.addons.map((a) => a.id),
          quantity: l.quantity,
          specialInstructions: l.specialInstructions,
        })),
        couponCode: couponCode.trim() || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
      });

      if ("error" in result) {
        if (result.error.includes("Table PIN") && tableId) {
          setTablePin("");
          try {
            sessionStorage.removeItem(`rajrasoi_pin_${tableId}`);
          } catch {
            // ignore
          }
        }
        setError(result.error);
        return;
      }

      clear();
      onOpenChange(false);
      router.push(`/menu/${restaurantSlug}/${branchSlug}/order/${result.orderId}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your order</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {lines.map((line) => (
            <div key={line.key} className="flex items-start justify-between gap-2 border-b pb-3 last:border-0">
              <div className="flex-1">
                <p className="font-medium">{line.itemName}</p>
                {line.variantName ? (
                  <p className="text-xs text-muted-foreground">{line.variantName}</p>
                ) : null}
                {line.addons.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {line.addons.map((a) => a.name).join(", ")}
                  </p>
                ) : null}
                {line.specialInstructions ? (
                  <p className="text-xs text-muted-foreground italic">&ldquo;{line.specialInstructions}&rdquo;</p>
                ) : null}
                <div className="mt-1 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-6"
                    onClick={() => updateQuantity(line.key, line.quantity - 1)}
                  >
                    −
                  </Button>
                  <span className="w-4 text-center text-sm">{line.quantity}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-6"
                    onClick={() => updateQuantity(line.key, line.quantity + 1)}
                  >
                    +
                  </Button>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    className="ml-2 text-xs text-muted-foreground underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <p className="font-medium">₹{lineTotal(line)}</p>
            </div>
          ))}
          {lines.length === 0 && <p className="text-sm text-muted-foreground">Your cart is empty.</p>}
        </div>

        {lines.length > 0 && (
          <>
            <div className="flex items-center justify-between border-t pt-3 font-medium">
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Tax, service charge and any coupon discount are applied when you place the order.
            </p>

            <div className="flex flex-col gap-3 border-t pt-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="couponCode">Coupon code (optional)</Label>
                <Input
                  id="couponCode"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter coupon code"
                />
              </div>
              <div className="flex gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="customerName">Your Name *</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter name"
                    required
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="customerPhone">WhatsApp / Mobile *</Label>
                  <Input
                    id="customerPhone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="10-digit number"
                    inputMode="tel"
                    required
                  />
                </div>
              </div>

              {tableId && pinRequired ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="tablePin">4-Digit Table PIN *</Label>
                  <Input
                    id="tablePin"
                    value={tablePin}
                    onChange={(e) => setTablePin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="Ask waiter or check table card"
                    inputMode="numeric"
                    maxLength={4}
                    required
                  />
                </div>
              ) : null}

              {visibleLoyalty ? (
                <div className="rounded-md border bg-muted/40 p-3 text-xs">
                  <div className="flex items-center justify-between font-medium">
                    <span>Loyalty Stamp Card</span>
                    <span>
                      {visibleLoyalty.stamps} / {visibleLoyalty.required} stamps
                    </span>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {Array.from({ length: visibleLoyalty.required }, (_, idx) => (
                      <span
                        key={idx}
                        className={`flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold ${
                          idx < visibleLoyalty.stamps
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-muted-foreground/30 bg-background text-muted-foreground"
                        }`}
                      >
                        {idx < visibleLoyalty.stamps ? "★" : idx + 1}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    {visibleLoyalty.stamps >= visibleLoyalty.required
                      ? `Reward unlocked: ${visibleLoyalty.rewardText} (show at counter)`
                      : `Orders ₹${visibleLoyalty.minOrder}+ earn 1 stamp · Reward: ${visibleLoyalty.rewardText}`}
                  </p>
                </div>
              ) : null}
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button onClick={handlePlaceOrder} disabled={isPending} className="w-full">
              {isPending ? "Placing order…" : "Place order"}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
