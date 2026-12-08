"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type ManagerKitchenOrder = {
  id: string;
  orderNumber: number;
  status: string;
  tableLabel: string;
};

export type ManagerRequestItem = {
  id: string;
  tableLabel: string;
  text: string;
  resolvedBy: string | null;
};

export type ManagerBillItem = {
  id: string;
  tableLabel: string;
  totalAmount: number;
  status: string;
};

export function ManagerLiveFeeds({
  kitchenLive,
  requests,
  bills,
}: {
  kitchenLive: ManagerKitchenOrder[];
  requests: ManagerRequestItem[];
  bills: ManagerBillItem[];
}) {
  const [mobileTab, setMobileTab] = useState<"kitchen" | "requests" | "bills">("kitchen");

  const kitchenCard = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live Kitchen ({kitchenLive.length})</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {kitchenLive.map((order) => (
          <div key={order.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
            <span>
              <strong>{order.tableLabel}</strong> · #{order.orderNumber}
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
  );

  const requestsCard = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Waiter & Customer Requests ({requests.length})</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {requests.map((req) => (
          <div key={req.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
            <span className="truncate pr-2 capitalize">
              <strong>{req.tableLabel}:</strong> {req.text}
            </span>
            <Badge variant={req.resolvedBy !== null ? "outline" : "destructive"}>
              {req.resolvedBy !== null ? req.resolvedBy || "Resolved" : "Pending"}
            </Badge>
          </div>
        ))}
        {requests.length === 0 && (
          <p className="text-xs text-muted-foreground">No requests in this date range.</p>
        )}
      </CardContent>
    </Card>
  );

  const billsCard = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cashier Bills Feed ({bills.length})</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {bills.map((bill) => (
          <div key={bill.id} className="flex items-center justify-between border-b py-1.5 text-xs last:border-0">
            <span>
              <strong>{bill.tableLabel}</strong> · ₹{bill.totalAmount}
            </span>
            <Badge variant={bill.status === "paid" ? "brand" : "destructive"} className="capitalize">
              {bill.status}
            </Badge>
          </div>
        ))}
        {bills.length === 0 && (
          <p className="text-xs text-muted-foreground">No bills in this date range.</p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Mobile top feed selector so staff don't scroll 3 stacked rows on phones */}
      <div className="flex gap-1.5 lg:hidden">
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "kitchen" ? "default" : "outline"}
          onClick={() => setMobileTab("kitchen")}
          className="flex-1 px-2 text-xs"
        >
          Kitchen ({kitchenLive.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "requests" ? "default" : "outline"}
          onClick={() => setMobileTab("requests")}
          className="flex-1 px-2 text-xs"
        >
          Requests ({requests.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "bills" ? "default" : "outline"}
          onClick={() => setMobileTab("bills")}
          className="flex-1 px-2 text-xs"
        >
          Bills ({bills.length})
        </Button>
      </div>

      <div className="lg:hidden">
        {mobileTab === "kitchen" ? kitchenCard : null}
        {mobileTab === "requests" ? requestsCard : null}
        {mobileTab === "bills" ? billsCard : null}
      </div>

      {/* Desktop 3-column layout */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-3">
        {kitchenCard}
        {requestsCard}
        {billsCard}
      </div>
    </div>
  );
}
