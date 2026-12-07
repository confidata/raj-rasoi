"use client";

import { useMemo, useState, useTransition } from "react";
import { Search } from "lucide-react";

import { toggleMenuItemByManager } from "@/app/actions/staff-ops";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Item = {
  id: string;
  name: string;
  base_price: number;
  is_available: boolean;
  categoryName: string;
};

export function ManagerMenuList({ items }: { items: Item[] }) {
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.categoryName.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search dish or category to mark In Stock / Sold Out…"
          className="pl-9"
        />
      </div>

      <div className="max-h-96 divide-y overflow-y-auto rounded-lg border bg-background">
        {filtered.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{item.name}</p>
              <p className="text-xs text-muted-foreground">
                {item.categoryName} · ₹{item.base_price}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!item.is_available ? <Badge variant="destructive">Sold Out</Badge> : null}
              <Button
                type="button"
                size="sm"
                variant={item.is_available ? "outline" : "destructive"}
                disabled={isPending}
                onClick={() =>
                  startTransition(() => {
                    void toggleMenuItemByManager(item.id, !item.is_available);
                  })
                }
                className="h-7 px-2.5 text-xs"
              >
                {item.is_available ? "In Stock" : "Sold Out"}
              </Button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="p-4 text-center text-sm text-muted-foreground">No matching items.</p>
        )}
      </div>
    </div>
  );
}
