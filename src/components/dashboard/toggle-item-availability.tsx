"use client";

import { useTransition } from "react";

import { toggleMenuItemAvailability } from "@/app/actions/menu";
import { Button } from "@/components/ui/button";

export function ToggleItemAvailability({
  itemId,
  isAvailable,
}: {
  itemId: string;
  isAvailable: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant={isAvailable ? "outline" : "destructive"}
      disabled={isPending}
      onClick={() => startTransition(() => { void toggleMenuItemAvailability(itemId, !isAvailable); })}
      className="h-7 px-2.5 text-xs"
    >
      {isPending ? "…" : isAvailable ? "In Stock" : "Sold Out"}
    </Button>
  );
}
