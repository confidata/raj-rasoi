"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Award, MessageCircle, Pencil, Printer, QrCode, Wallet } from "lucide-react";

import { editBillAmount, markBillPaid, redeemCustomerStamps } from "@/app/actions/staff-ops";
import { QrCodeImage } from "@/components/qr-code-image";
import { EditCustomerButton } from "@/components/staff/edit-customer-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type BillItem = {
  item_name: string;
  variant_name: string | null;
  quantity: number;
  unit_price: number;
};

type Bill = {
  id: string;
  total_amount: number;
  status: string;
  restaurantName: string;
  tableLabel: string;
  tablePin: string | null;
  tableSessionId: string | null;
  unservedCount: number;
  items: BillItem[];
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  stamps: number;
  stampsRequired: number;
  rewardText: string;
  whatsappUrl: string | null;
  /** UPI payment deep-link URI, null when the restaurant hasn't set a UPI ID. */
  upiUri: string | null;
};

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
] as const;

export function BillCard({ bill }: { bill: Bill }) {
  const [method, setMethod] = useState<(typeof METHODS)[number]["value"]>("cash");
  const [showQr, setShowQr] = useState(false);
  const [showEditBill, setShowEditBill] = useState(false);
  const [editedTotal, setEditedTotal] = useState(String(bill.total_amount));
  const [editError, setEditError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isPaid = bill.status === "paid";

  function handlePrint() {
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) return;
    const rows = bill.items
      .map(
        (i) =>
          `<tr><td>${i.item_name}${i.variant_name ? ` (${i.variant_name})` : ""} × ${i.quantity}</td><td style="text-align:right">₹${i.unit_price * i.quantity}</td></tr>`,
      )
      .join("");
    win.document.write(`
      <html><head><title>Bill - ${bill.tableLabel}</title>
      <style>body{font-family:monospace;padding:16px;max-width:340px;margin:auto}h2,p{margin:4px 0;text-align:center}table{width:100%;border-collapse:collapse;margin:12px 0;border-top:1px dashed #000;border-bottom:1px dashed #000}td{padding:4px 0;font-size:13px}.tot{font-size:16px;font-weight:bold;display:flex;justify-content:space-between}</style>
      </head><body>
      <h2>${bill.restaurantName}</h2>
      <p>${bill.tableLabel} · ${bill.customerName || "Guest"}${bill.customerPhone ? ` (+91 ${bill.customerPhone})` : ""}</p>
      <p>${new Date().toLocaleString()}</p>
      <table>${rows}</table>
      <div class="tot"><span>TOTAL</span><span>₹${bill.total_amount}</span></div>
      <p style="margin-top:16px">Thank you for dining with us!</p>
      <script>window.onload=function(){window.print();}</script>
      </body></html>
    `);
    win.document.close();
  }

  function handleSaveTotal(e: React.FormEvent) {
    e.preventDefault();
    setEditError(null);
    startTransition(async () => {
      const res = await editBillAmount(bill.id, Number(editedTotal));
      if (res.error) {
        setEditError(res.error);
        return;
      }
      setShowEditBill(false);
    });
  }

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-3 pt-6">
          <div className="flex items-baseline justify-between">
            <div className="flex items-center gap-2">
              <p className="font-medium">{bill.tableLabel}</p>
              {!isPaid && bill.tablePin ? (
                <Badge variant="outline" className="font-mono text-xs">
                  PIN: {bill.tablePin}
                </Badge>
              ) : null}
              {isPaid ? <Badge variant="brand">Paid</Badge> : null}
            </div>
            <div className="flex items-center gap-1">
              <p className="text-xl font-semibold">₹{bill.total_amount}</p>
              {!isPaid ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  title="Edit bill amount"
                  onClick={() => {
                    setEditedTotal(String(bill.total_amount));
                    setShowEditBill(true);
                  }}
                >
                  <Pencil className="size-3.5" />
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs">
            <div>
              <p className="font-medium">{bill.customerName || "Guest"}</p>
              <p className="text-muted-foreground">{bill.customerPhone ? `+91 ${bill.customerPhone}` : "No phone"}</p>
            </div>
            {bill.tableSessionId ? (
              <EditCustomerButton
                tableSessionId={bill.tableSessionId}
                initialName={bill.customerName}
                initialPhone={bill.customerPhone}
              />
            ) : null}
          </div>

          {bill.customerId ? (
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Award className="size-3.5 text-brand" />
                Stamps: {bill.stamps} / {bill.stampsRequired}
              </span>
              {!isPaid && bill.stamps >= bill.stampsRequired ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={isPending}
                  onClick={() => startTransition(() => { void redeemCustomerStamps(bill.customerId!); })}
                >
                  Redeem ({bill.rewardText})
                </Button>
              ) : null}
            </div>
          ) : null}

          {!isPaid && bill.unservedCount > 0 ? (
            <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
              <AlertTriangle className="size-3.5 shrink-0" />
              <span>
                {bill.unservedCount} order{bill.unservedCount > 1 ? "s" : ""} still in kitchen / not served yet
              </span>
            </div>
          ) : null}

          {!isPaid ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMethod(m.value)}
                    className={cn(
                      "rounded-md border px-2 py-2 text-sm font-medium transition-colors",
                      method === m.value ? "border-brand bg-brand text-brand-foreground" : "hover:bg-accent",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {method === "upi" ? (
                bill.upiUri ? (
                  <Button type="button" variant="outline" onClick={() => setShowQr(true)}>
                    <QrCode className="size-4" />
                    Show QR to customer
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No UPI ID set. The owner can add one in Settings to show a payment QR here.
                  </p>
                )
              ) : null}

              <Button
                disabled={isPending}
                onClick={() => startTransition(() => markBillPaid(bill.id, method))}
              >
                <Wallet className="size-4" />
                {isPending
                  ? "Saving…"
                  : `Mark paid & Reset PIN · ${METHODS.find((m) => m.value === method)?.label}`}
              </Button>
            </>
          ) : null}

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={handlePrint} className="flex-1">
              <Printer className="size-4" />
              Print Bill
            </Button>
            {bill.whatsappUrl ? (
              <Button asChild variant={isPaid ? "default" : "outline"} className="flex-1">
                <a href={bill.whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4" />
                  WhatsApp Bill
                </a>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showQr} onOpenChange={setShowQr}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>{bill.tableLabel} · ₹{bill.total_amount}</DialogTitle>
          </DialogHeader>
          {bill.upiUri ? (
            <div className="flex flex-col items-center gap-3">
              <QrCodeImage
                value={bill.upiUri}
                alt="UPI payment QR"
                size={260}
                className="aspect-square w-full rounded-md border"
              />
              <p className="text-center text-xs text-muted-foreground">
                Customer scans with any UPI app. Confirm the payment landed, then tap Mark paid & Reset PIN.
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={showEditBill} onOpenChange={setShowEditBill}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Edit Bill Amount ({bill.tableLabel})</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTotal} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="billTotal">Final Total (₹)</Label>
              <Input
                id="billTotal"
                type="number"
                step="0.01"
                min="0"
                value={editedTotal}
                onChange={(e) => setEditedTotal(e.target.value)}
                required
              />
            </div>
            {editError ? <p className="text-sm text-destructive">{editError}</p> : null}
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save Bill Amount"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
