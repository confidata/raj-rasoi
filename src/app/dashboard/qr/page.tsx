import QRCode from "qrcode";

import { QrFilterGrid } from "@/components/dashboard/qr-filter-grid";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function shortTableSlug(label: string): string {
  const lower = label.trim().toLowerCase();
  if (/^t\d+$/.test(lower)) return `table${lower.slice(1)}`;
  return lower.replace(/\s+/g, "");
}

function sortOrderKey(label: string): [number, number, string] {
  const lower = label.toLowerCase();
  if (/^t\d+$/.test(lower)) return [0, Number(lower.slice(1)), lower];
  if (lower.startsWith("room")) {
    const num = Number(lower.replace(/\D/g, "")) || 999;
    return [1, num, lower];
  }
  if (lower === "parcel") return [2, 0, lower];
  return [3, 0, lower];
}

export default async function QrPage() {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: branches } = await supabase
    .from("branches")
    .select("id, slug, name, restaurant_tables(id, label)")
    .eq("restaurant_id", restaurant.restaurantId);

  const branchCards = await Promise.all(
    (branches ?? []).map(async (branch) => {
      const generalUrl = `${siteUrl()}/`;
      const generalQr = await QRCode.toDataURL(generalUrl, { margin: 1, width: 160 });

      const sortedTables = [...branch.restaurant_tables].sort((a, b) => {
        const ka = sortOrderKey(a.label);
        const kb = sortOrderKey(b.label);
        if (ka[0] !== kb[0]) return ka[0] - kb[0];
        if (ka[1] !== kb[1]) return ka[1] - kb[1];
        return ka[2].localeCompare(kb[2]);
      });

      const tableQrs = await Promise.all(
        sortedTables.map(async (table) => {
          const url = `${siteUrl()}/${shortTableSlug(table.label)}`;
          const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 160 });
          return { id: table.id, label: table.label, url, dataUrl };
        }),
      );

      return { ...branch, generalUrl, generalQr, tableQrs };
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">QR Codes</h1>
        <p className="text-muted-foreground">
          Permanent QR codes for every Table, Room, and Parcel counter. These QR codes never change —
          only the 4-digit Table PIN rotates after a customer pays.
        </p>
      </div>

      {branchCards.map((branch) => (
        <Card key={branch.id}>
          <CardHeader>
            <CardTitle className="text-base">{branch.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex items-center gap-4 border-b pb-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={branch.generalQr} alt="General menu QR" className="size-24 rounded" />
              <div>
                <p className="font-medium">Main Menu QR (Explore Menu)</p>
                <p className="text-xs break-all text-muted-foreground">{branch.generalUrl}</p>
              </div>
            </div>

            <QrFilterGrid items={branch.tableQrs} />
          </CardContent>
        </Card>
      ))}
      {(!branches || branches.length === 0) && (
        <p className="text-sm text-muted-foreground">No branches yet.</p>
      )}
    </div>
  );
}
