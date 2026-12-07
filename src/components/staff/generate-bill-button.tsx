"use client";

import { useTransition } from "react";
import { Receipt } from "lucide-react";

import { generateBillForSession } from "@/app/actions/staff-ops";
import { Button } from "@/components/ui/button";

export function GenerateBillButton({ tableSessionId }: { tableSessionId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(() => { void generateBillForSession(tableSessionId); })}
      className="w-full"
    >
      <Receipt className="size-4" />
      {isPending ? "Generating…" : "Generate Bill"}
    </Button>
  );
}
