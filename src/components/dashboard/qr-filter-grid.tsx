"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

type QrItem = { id: string; label: string; url: string; dataUrl: string };

export function QrFilterGrid({ items }: { items: QrItem[] }) {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | "tables" | "rooms" | "parcel">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => {
      const lower = t.label.toLowerCase();
      const matchesType =
        filterType === "all" ||
        (filterType === "tables" && /^t\d+$/.test(lower)) ||
        (filterType === "rooms" && lower.startsWith("room")) ||
        (filterType === "parcel" && lower === "parcel");
      const matchesQuery = !q || lower.includes(q) || t.url.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [items, search, filterType]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Table, Room, or Parcel…"
            className="pl-9"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as typeof filterType)}
          aria-label="Filter QR type"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All ({items.length})</option>
          <option value="tables">Tables Only</option>
          <option value="rooms">Rooms Only</option>
          <option value="parcel">Parcel Only</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((table) => (
          <div key={table.id} className="flex items-center gap-3 rounded-md border p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={table.dataUrl} alt={`QR for ${table.label}`} className="size-16 rounded" />
            <div>
              <p className="text-sm font-medium">{table.label}</p>
              <p className="text-xs break-all text-muted-foreground">{table.url}</p>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full text-sm text-muted-foreground">No matching QR codes.</p>
        )}
      </div>
    </div>
  );
}
