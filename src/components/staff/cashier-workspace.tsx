"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Bell, CheckCircle2, KeyRound, Receipt, Search, Users } from "lucide-react";

import { BillCard } from "@/components/staff/bill-card";
import { EditCustomerButton } from "@/components/staff/edit-customer-dialog";
import { GenerateBillButton } from "@/components/staff/generate-bill-button";
import { ResetPinButton } from "@/components/staff/reset-pin-button";
import { type WorkspaceTable } from "@/components/staff/waiter-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type CashierBill = React.ComponentProps<typeof BillCard>["bill"];

export type UnbilledSession = {
  id: string;
  tableId: string;
  tableLabel: string;
  tablePin: string | null;
  pinRequired: boolean;
  runningTotal: number;
  customerName: string | null;
  customerPhone: string | null;
};

export type CashierRequest = {
  id: string;
  tableLabel: string;
  text: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
};

function matchesLocation(label: string, locationFilter: "both" | "tables" | "rooms") {
  const lower = label.toLowerCase();
  if (locationFilter === "rooms") return lower.startsWith("room");
  if (locationFilter === "tables") return !lower.startsWith("room");
  return true;
}

const PIN_FILTER_STORAGE_KEY = "thaliq_cashier_pin_filter";
const PIN_FILTER_EVENT = "thaliq-pin-filter-change";
type PinLocationFilter = "tables" | "rooms" | "both" | "";

function subscribePinFilter(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PIN_FILTER_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PIN_FILTER_EVENT, callback);
  };
}

function getPinFilterSnapshot(): PinLocationFilter {
  try {
    const saved = window.localStorage.getItem(PIN_FILTER_STORAGE_KEY);
    if (saved === "tables" || saved === "rooms" || saved === "both") return saved;
  } catch {
    // Ignore storage access errors in private browsing.
  }
  return "";
}

function getPinFilterServerSnapshot(): PinLocationFilter {
  return "";
}

export function CashierWorkspace({
  openCards,
  paidCards,
  unbilledSessions,
  recentRequests,
  tables,
}: {
  openCards: CashierBill[];
  paidCards: CashierBill[];
  unbilledSessions: UnbilledSession[];
  recentRequests: CashierRequest[];
  tables: WorkspaceTable[];
}) {
  const [tab, setTab] = useState<"open" | "unbilled" | "paid" | "requests" | "pins">("open");
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<"both" | "tables" | "rooms">("both");
  const pinFilter = useSyncExternalStore(
    subscribePinFilter,
    getPinFilterSnapshot,
    getPinFilterServerSnapshot,
  );
  const [sortBy, setSortBy] = useState<"latest" | "amount_desc" | "amount_asc" | "name">("latest");

  function handleSelectPinFilter(choice: "tables" | "rooms" | "both") {
    try {
      window.localStorage.setItem(PIN_FILTER_STORAGE_KEY, choice);
      window.dispatchEvent(new Event(PIN_FILTER_EVENT));
    } catch {
      // Ignore storage access errors.
    }
  }

  const q = search.trim().toLowerCase();

  const filteredOpen = useMemo(() => {
    const list = openCards.filter((b) => {
      if (!matchesLocation(b.tableLabel, locationFilter)) return false;
      if (!q) return true;
      return (
        b.tableLabel.toLowerCase().includes(q) ||
        (b.customerName ?? "").toLowerCase().includes(q) ||
        (b.customerPhone ?? "").includes(q) ||
        (b.tablePin ?? "").includes(q)
      );
    });

    if (sortBy === "amount_desc") list.sort((a, b) => b.total_amount - a.total_amount);
    else if (sortBy === "amount_asc") list.sort((a, b) => a.total_amount - b.total_amount);
    else if (sortBy === "name") list.sort((a, b) => a.tableLabel.localeCompare(b.tableLabel));
    return list;
  }, [openCards, q, sortBy, locationFilter]);

  const filteredPaid = useMemo(() => {
    const list = paidCards.filter((b) => {
      if (!matchesLocation(b.tableLabel, locationFilter)) return false;
      if (!q) return true;
      return (
        b.tableLabel.toLowerCase().includes(q) ||
        (b.customerName ?? "").toLowerCase().includes(q) ||
        (b.customerPhone ?? "").includes(q)
      );
    });

    if (sortBy === "amount_desc") list.sort((a, b) => b.total_amount - a.total_amount);
    else if (sortBy === "amount_asc") list.sort((a, b) => a.total_amount - b.total_amount);
    else if (sortBy === "name") list.sort((a, b) => a.tableLabel.localeCompare(b.tableLabel));
    return list;
  }, [paidCards, q, sortBy, locationFilter]);

  const filteredUnbilled = useMemo(() => {
    const list = unbilledSessions.filter((s) => {
      if (!matchesLocation(s.tableLabel, locationFilter)) return false;
      if (!q) return true;
      return (
        s.tableLabel.toLowerCase().includes(q) ||
        (s.customerName ?? "").toLowerCase().includes(q) ||
        (s.customerPhone ?? "").includes(q) ||
        (s.tablePin ?? "").includes(q)
      );
    });

    if (sortBy === "amount_desc") list.sort((a, b) => b.runningTotal - a.runningTotal);
    else if (sortBy === "amount_asc") list.sort((a, b) => a.runningTotal - b.runningTotal);
    else if (sortBy === "name") list.sort((a, b) => a.tableLabel.localeCompare(b.tableLabel));
    return list;
  }, [unbilledSessions, q, sortBy, locationFilter]);

  const filteredRequests = useMemo(() => {
    return recentRequests.filter((r) => {
      if (!matchesLocation(r.tableLabel, locationFilter)) return false;
      if (!q) return true;
      return (
        r.tableLabel.toLowerCase().includes(q) ||
        r.text.toLowerCase().includes(q) ||
        (r.resolvedBy ?? "").toLowerCase().includes(q)
      );
    });
  }, [recentRequests, q, locationFilter]);

  const filteredPins = useMemo(() => {
    if (!pinFilter) return [];
    const list = tables.filter((t) => {
      if (!matchesLocation(t.label, pinFilter)) return false;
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
    }
    return list;
  }, [tables, pinFilter, q, sortBy]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tab === "open" ? "default" : "outline"}
          onClick={() => setTab("open")}
        >
          <Receipt className="size-4" />
          Open & Requested ({openCards.length})
        </Button>
        <Button
          type="button"
          variant={tab === "unbilled" ? "default" : "outline"}
          onClick={() => setTab("unbilled")}
        >
          <Users className="size-4" />
          Active Seated ({unbilledSessions.length})
        </Button>
        <Button
          type="button"
          variant={tab === "paid" ? "default" : "outline"}
          onClick={() => setTab("paid")}
        >
          <CheckCircle2 className="size-4" />
          Recently Paid / WhatsApp ({paidCards.length})
        </Button>
        <Button
          type="button"
          variant={tab === "requests" ? "default" : "outline"}
          onClick={() => setTab("requests")}
        >
          <Bell className="size-4" />
          Requests ({recentRequests.filter((r) => !r.resolvedAt).length} pending)
        </Button>
        <Button
          type="button"
          variant={tab === "pins" ? "default" : "outline"}
          onClick={() => setTab("pins")}
        >
          <KeyRound className="size-4" />
          Table & Room PINs ({tables.length})
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search table, room, name, phone, PIN…"
            className="pl-9"
          />
        </div>
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value as typeof locationFilter)}
          aria-label="Filter Tables or Rooms"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="both">Show: Both (Tables & Rooms)</option>
          <option value="tables">Show: Tables & Parcel Only</option>
          <option value="rooms">Show: Hotel Rooms Only</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort bills"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="latest">Sort: Latest First</option>
          <option value="amount_desc">Sort: Amount High → Low</option>
          <option value="amount_asc">Sort: Amount Low → High</option>
          <option value="name">Sort: Table / Room A–Z</option>
        </select>
      </div>

      {tab === "open" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOpen.map((bill) => (
            <BillCard key={bill.id} bill={bill} />
          ))}
          {filteredOpen.length === 0 && (
            <p className="col-span-full text-sm text-muted-foreground">No open or matching bills.</p>
          )}
        </div>
      ) : null}

      {tab === "unbilled" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredUnbilled.map((s) => (
            <Card key={s.id}>
              <CardContent className="flex flex-col gap-3 pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{s.tableLabel}</span>
                    {s.pinRequired && s.tablePin ? (
                      <Badge variant="outline" className="font-mono text-xs">
                        PIN: {s.tablePin}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="text-lg font-semibold">₹{s.runningTotal}</span>
                </div>

                <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs">
                  <div>
                    <p className="font-medium">{s.customerName || "Guest"}</p>
                    <p className="text-muted-foreground">
                      {s.customerPhone ? `+91 ${s.customerPhone}` : "No phone"}
                    </p>
                  </div>
                  <EditCustomerButton
                    tableSessionId={s.id}
                    initialName={s.customerName}
                    initialPhone={s.customerPhone}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <GenerateBillButton tableSessionId={s.id} />
                  </div>
                  {s.pinRequired ? <ResetPinButton tableId={s.tableId} /> : null}
                </div>
              </CardContent>
            </Card>
          ))}
          {filteredUnbilled.length === 0 && (
            <p className="col-span-full text-sm text-muted-foreground">No active unbilled tables.</p>
          )}
        </div>
      ) : null}

      {tab === "paid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPaid.map((bill) => (
            <BillCard key={bill.id} bill={bill} />
          ))}
          {filteredPaid.length === 0 && (
            <p className="col-span-full text-sm text-muted-foreground">No recently paid bills.</p>
          )}
        </div>
      ) : null}

      {tab === "requests" ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between rounded-md border bg-background px-3 py-2 text-xs"
            >
              <span className="font-medium capitalize">
                {req.tableLabel}: {req.text}
              </span>
              <Badge variant={req.resolvedAt ? "outline" : "destructive"}>
                {req.resolvedAt ? `Resolved (${req.resolvedBy ?? "Waiter"})` : "Pending"}
              </Badge>
            </div>
          ))}
          {filteredRequests.length === 0 && (
            <p className="col-span-full text-sm text-muted-foreground">No matching requests.</p>
          )}
        </div>
      ) : null}

      {tab === "pins" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <span className="text-xs font-medium text-muted-foreground">
              PIN View (saved automatically):
            </span>
            <Button
              type="button"
              size="sm"
              variant={pinFilter === "tables" ? "default" : "outline"}
              onClick={() => handleSelectPinFilter("tables")}
            >
              Only Tables
            </Button>
            <Button
              type="button"
              size="sm"
              variant={pinFilter === "rooms" ? "default" : "outline"}
              onClick={() => handleSelectPinFilter("rooms")}
            >
              Only Hotel Rooms
            </Button>
            <Button
              type="button"
              size="sm"
              variant={pinFilter === "both" ? "default" : "outline"}
              onClick={() => handleSelectPinFilter("both")}
            >
              Both (Tables & Rooms)
            </Button>
          </div>

          {!pinFilter ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Select <strong>Only Tables</strong>, <strong>Only Hotel Rooms</strong>, or{" "}
                <strong>Both</strong> above to view PINs. Your choice will be saved.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {filteredPins.map((table) => {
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
                    : `Live (${table.status.replace("_", " ")})`;

                return (
                  <Card key={table.id} className={cardBorder}>
                    <CardContent className="flex flex-col gap-2 pt-4">
                      <div className="flex items-center justify-between gap-2">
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
                      <p className="text-xs capitalize text-muted-foreground">{statusLabel}</p>
                      {table.activeSession ? (
                        <div className="flex items-center justify-between border-t pt-2 text-xs">
                          <div>
                            <p className="font-medium">
                              {table.activeSession.customerName || "Guest"}
                            </p>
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
              {filteredPins.length === 0 && (
                <p className="col-span-full text-sm text-muted-foreground">
                  No matching tables or rooms.
                </p>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
