"use client";

import { useState, useTransition } from "react";
import { XCircle } from "lucide-react";

import { advanceOrderStatus, rejectOrderByKitchen } from "@/app/actions/staff-ops";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ACTION_LABEL: Record<string, string> = {
  pending: "Accept",
  accepted: "Start preparing",
  preparing: "Mark ready",
};

const QUICK_REASONS = [
  "Item out of stock",
  "Ingredient unavailable",
  "Kitchen unable to prepare right now",
];

type OrderItem = { id: string; item_name: string; quantity: number };

export function KitchenOrderCard({
  order,
}: {
  order: { id: string; order_number: number; status: string; order_items: OrderItem[]; tableLabel: string | null };
}) {
  const [isPending, startTransition] = useTransition();
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("Item out of stock");
  const actionLabel = ACTION_LABEL[order.status];

  function handleReject(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await rejectOrderByKitchen(order.id, reason);
      if (!res.error) setShowReject(false);
    });
  }

  return (
    <>
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">
            {order.tableLabel ? `${order.tableLabel} · #${order.order_number}` : `Order #${order.order_number}`}
          </CardTitle>
          <Badge className="capitalize">{order.status}</Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ul className="text-sm">
            {order.order_items.map((item) => (
              <li key={item.id}>
                {item.item_name} × {item.quantity}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            {actionLabel ? (
              <Button
                className="flex-1"
                disabled={isPending}
                onClick={() => startTransition(() => advanceOrderStatus(order.id))}
              >
                {isPending ? "Updating…" : actionLabel}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="destructive"
              size="icon"
              disabled={isPending}
              title="Reject / Cancel order"
              onClick={() => setShowReject(true)}
            >
              <XCircle className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showReject} onOpenChange={setShowReject}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject Order #{order.order_number}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReject} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-full border px-2.5 py-1 text-xs ${
                    reason === r ? "border-brand bg-brand text-brand-foreground" : "hover:bg-accent"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rejectReason">Reason shown to customer</Label>
              <Input
                id="rejectReason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Rejecting…" : "Confirm Reject Order"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
