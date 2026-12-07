"use client";

import { useState, useTransition } from "react";
import { Receipt } from "lucide-react";

import { requestWaiterAssistance } from "@/app/actions/waiter-requests";
import { Button } from "@/components/ui/button";

export function RequestBillButton({
  branchId,
  tableId,
  alreadyRequested,
}: {
  branchId: string;
  tableId: string;
  alreadyRequested: boolean;
}) {
  const [requested, setRequested] = useState(alreadyRequested);
  const [isPending, startTransition] = useTransition();

  function handleRequest() {
    startTransition(async () => {
      const res = await requestWaiterAssistance(branchId, tableId, "bill");
      if (!res.error) setRequested(true);
    });
  }

  return (
    <Button
      type="button"
      variant={requested ? "secondary" : "outline"}
      disabled={isPending || requested}
      onClick={handleRequest}
      className="w-full"
    >
      <Receipt className="size-4" />
      {requested ? "Bill Requested — Cashier notified" : isPending ? "Requesting…" : "Request Final Bill"}
    </Button>
  );
}
