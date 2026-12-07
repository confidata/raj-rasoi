"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";

import { resetTablePin } from "@/app/actions/staff-ops";
import { Button } from "@/components/ui/button";

export function ResetPinButton({ tableId }: { tableId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(() => { void resetTablePin(tableId); })}
      className="h-7 px-2 text-xs"
      title="Generate a new 4-digit Table PIN"
    >
      <RefreshCw className={`mr-1 size-3 ${isPending ? "animate-spin" : ""}`} />
      Reset PIN
    </Button>
  );
}
