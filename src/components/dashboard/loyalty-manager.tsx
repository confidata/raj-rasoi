"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Award, Minus, Plus, Search } from "lucide-react";

import { adjustCustomerStamps, updateLoyaltySettings } from "@/app/actions/loyalty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type LoyaltyCustomerRow = {
  customerId: string;
  name: string | null;
  phone: string | null;
  stamps: number;
};

export function LoyaltyManager({
  settings,
  customers,
}: {
  settings: {
    stampsRequired: number;
    minOrder: number;
    rewardText: string;
  };
  customers: LoyaltyCustomerRow[];
}) {
  const [state, formAction, isSaving] = useActionState(updateLoyaltySettings, { error: null });
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.phone ?? "").includes(q),
    );
  }, [customers, search]);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stamp Card Rules</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="stampsRequired">Stamps Needed for Reward</Label>
              <Input
                id="stampsRequired"
                name="stampsRequired"
                type="number"
                min={1}
                max={50}
                defaultValue={settings.stampsRequired}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="minOrder">Minimum Bill to Earn 1 Stamp (₹)</Label>
              <Input
                id="minOrder"
                name="minOrder"
                type="number"
                min={0}
                defaultValue={settings.minOrder}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rewardText">Reward Description</Label>
              <Input
                id="rewardText"
                name="rewardText"
                defaultValue={settings.rewardText}
                placeholder="₹100 Off on your next order"
                required
              />
            </div>
            <div className="flex items-center gap-3 sm:col-span-3">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : "Save Loyalty Rules"}
              </Button>
              {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
              {state.savedAt && !state.error ? (
                <p className="text-sm text-brand">Saved!</p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="size-4 text-brand" />
            Customer Stamps ({filtered.length})
          </CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name or phone…"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {filtered.map((c) => {
            const canRedeem = c.stamps >= settings.stampsRequired;
            return (
              <div
                key={c.customerId}
                className="flex flex-wrap items-center justify-between gap-2 border-b py-2.5 text-sm last:border-0"
              >
                <div>
                  <p className="font-medium">{c.name || "Guest"}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.phone ? `+91 ${c.phone}` : "No phone"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={canRedeem ? "brand" : "outline"}>
                    {c.stamps} / {settings.stampsRequired} stamps
                  </Badge>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-7"
                    disabled={isPending || c.stamps === 0}
                    onClick={() => startTransition(() => { void adjustCustomerStamps(c.customerId, -1); })}
                    title="Remove 1 stamp"
                  >
                    <Minus className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-7"
                    disabled={isPending}
                    onClick={() => startTransition(() => { void adjustCustomerStamps(c.customerId, 1); })}
                    title="Add 1 stamp"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                  {canRedeem ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(() => {
                          void adjustCustomerStamps(c.customerId, -settings.stampsRequired);
                        })
                      }
                      className="h-7 text-xs"
                    >
                      Claim Reward
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground">No matching customers yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
