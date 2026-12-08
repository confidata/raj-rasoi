"use client";

import { useMemo, useState } from "react";
import { KeyRound, Search, ShoppingBag } from "lucide-react";

import {
  matchesKeyLocation,
  PinLocationBar,
  useSavedKeyFilter,
} from "@/components/pin-location-bar";
import { EditCustomerButton } from "@/components/staff/edit-customer-dialog";
import { ResetPinButton } from "@/components/staff/reset-pin-button";
import { StaffQuickOrder, type StaffMenuItem } from "@/components/staff/staff-quick-order";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type WorkspaceTable = {
  id: string;
  label: string;
  status: string;
  table_pin: string | null;
  pin_required: boolean;
  activeSession: {
    id: string;
    customerName: string | null;
    customerPhone: string | null;
  } | null;
};

export function WaiterWorkspace({
  tables,
  posItems,
}: {
  tables: WorkspaceTable[];
  posItems: StaffMenuItem[];
}) {
  const [tab, setTab] = useState<"pins" | "pos">("pins");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"active" | "name" | "pin">("active");
  const [pinFilter, setPinFilter] = useSavedKeyFilter();

  const filteredTables = useMemo(() => {
    if (!pinFilter) return [];
    const q = search.trim().toLowerCase();
    const list = tables.filter((t) => {
      if (!matchesKeyLocation(t.label, pinFilter)) return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        (t.table_pin ?? "").includes(q) ||
        (t.activeSession?.customerName ?? "").toLowerCase().includes(q) ||
        (t.activeSession?.customerPhone ?? "").includes(q)
      );
    });

    if (sortBy === "name") {
      list.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    } else if (sortBy === "pin") {
      list.sort((a, b) => (a.table_pin ?? "").localeCompare(b.table_pin ?? ""));
    }
    return list;
  }, [tables, search, sortBy, pinFilter]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tab === "pins" ? "default" : "outline"}
          onClick={() => setTab("pins")}
          className="flex-1 sm:flex-none"
        >
          <KeyRound className="size-4" />
          Tables, Rooms & 4-Digit PINs ({tables.length})
        </Button>
        <Button
          type="button"
          variant={tab === "pos" ? "default" : "outline"}
          onClick={() => setTab("pos")}
          className="flex-1 sm:flex-none"
        >
          <ShoppingBag className="size-4" />
          Take Order (Staff POS)
        </Button>
      </div>

      {tab === "pins" ? (
        <div className="flex flex-col gap-3">
          <PinLocationBar value={pinFilter} onChange={setPinFilter} />

          {!pinFilter ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Select <strong>Restaurant Keys Only</strong>, <strong>Hotel Keys Only</strong>, or{" "}
                <strong>Both</strong> above to view PINs. Your choice will be saved.
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-52 flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search table, room, or 4-digit PIN…"
                    className="pl-9"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort tables"
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="active">Sort: Active First</option>
                  <option value="name">Sort: Name A–Z</option>
                  <option value="pin">Sort: PIN</option>
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredTables.map((table) => {
              const isEmpty = table.status === "available";
              const isBill = table.status === "bill_requested";
              const cardBorder = isEmpty
                ? "border-border"
                : isBill
                  ? "border-amber-500 bg-amber-500/5"
                  : "border-green-600 bg-green-500/5";
              const statusLabel = isEmpty
                ? "Empty"
                : isBill
                  ? "Bill Pending"
                  : `Customer Live (${table.status.replace("_", " ")})`;
              const statusColor = isEmpty
                ? "text-muted-foreground"
                : isBill
                  ? "font-medium text-amber-700 dark:text-amber-300"
                  : "font-medium text-green-700 dark:text-green-400";

              return (
                <Card key={table.id} className={cardBorder}>
                  <CardContent className="flex flex-col gap-2 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{table.label}</span>
                      <div className="flex items-center gap-1">
                        {table.pin_required ? (
                          <>
                            <Badge variant="outline" className="font-mono">
                              PIN: {table.table_pin}
                            </Badge>
                            <ResetPinButton tableId={table.id} />
                          </>
                        ) : (
                          <Badge variant="outline">No PIN</Badge>
                        )}
                      </div>
                    </div>
                    <p className={`text-xs capitalize ${statusColor}`}>{statusLabel}</p>
                    {table.activeSession ? (
                      <div className="flex items-center justify-between border-t pt-2 text-xs">
                        <div>
                          <p className="font-medium">{table.activeSession.customerName || "Guest"}</p>
                          <p className="text-muted-foreground">
                            {table.activeSession.customerPhone
                              ? `+91 ${table.activeSession.customerPhone}`
                              : "No phone"}
                          </p>
                        </div>
                        <EditCustomerButton
                          tableSessionId={table.activeSession.id}
                          initialName={table.activeSession.customerName}
                          initialPhone={table.activeSession.customerPhone}
                        />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
            {filteredTables.length === 0 && (
              <p className="col-span-full text-sm text-muted-foreground">
                No matching tables, rooms, or PINs.
              </p>
            )}
              </div>
            </>
          )}
        </div>
      ) : (
        <StaffQuickOrder
          tables={tables.map((t) => ({ id: t.id, label: t.label, activeSession: t.activeSession }))}
          items={posItems}
        />
      )}
    </section>
  );
}
