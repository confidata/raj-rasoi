"use client";

import {
  matchesKeyLocation,
  PinLocationBar,
  useSavedKeyFilter,
} from "@/components/pin-location-bar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const STATUS_VARIANT: Record<string, "default" | "brand" | "secondary" | "destructive" | "outline"> = {
  available: "secondary",
  occupied: "default",
  order_pending: "brand",
  preparing: "default",
  ready: "default",
  bill_requested: "destructive",
  cleaning: "outline",
};

export type DashboardTableItem = {
  id: string;
  label: string;
  status: string;
  table_pin: string | null;
  pin_required: boolean;
  branchName: string;
};

export function TablesPinGrid({ tables }: { tables: DashboardTableItem[] }) {
  const [pinFilter, setPinFilter] = useSavedKeyFilter();
  const filtered = tables.filter((t) => matchesKeyLocation(t.label, pinFilter));

  return (
    <div className="flex flex-col gap-4">
      <PinLocationBar value={pinFilter} onChange={setPinFilter} />

      {!pinFilter ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Select <strong>Restaurant Keys Only</strong>, <strong>Hotel Keys Only</strong>, or{" "}
            <strong>Both</strong> above to view tables & PINs. Your choice will be saved.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((table) => (
            <Card key={table.id}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="font-medium">{table.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {table.branchName}
                    {table.pin_required && table.table_pin ? ` · PIN: ${table.table_pin}` : " · No PIN"}
                  </p>
                </div>
                <Badge variant={STATUS_VARIANT[table.status] ?? "secondary"}>
                  {table.status.replace("_", " ")}
                </Badge>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground">No matching tables or rooms.</p>
          )}
        </div>
      )}
    </div>
  );
}
