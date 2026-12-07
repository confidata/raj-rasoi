import { notFound } from "next/navigation";

import { CartProvider } from "@/components/menu/cart-provider";
import { CustomerMenu } from "@/components/menu/customer-menu";
import { getMenuData } from "@/lib/menu-data";
import { createClient } from "@/lib/supabase/server";

function normalizeSlugCandidates(raw: string): string[] | null {
  const clean = decodeURIComponent(raw).trim().toLowerCase();
  if (clean === "parcel") return ["parcel"];
  const tableMatch = clean.match(/^(?:table|t)(\d+)$/);
  if (tableMatch) {
    return [`t${tableMatch[1]}`, `table ${tableMatch[1]}`, `table${tableMatch[1]}`];
  }
  const roomMatch = clean.match(/^room(\d+)$/);
  if (roomMatch) {
    return [`room ${roomMatch[1]}`, `room${roomMatch[1]}`];
  }
  return null;
}

export default async function RootLocationMenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const candidates = normalizeSlugCandidates(slug);
  if (!candidates) notFound();

  const data = await getMenuData("raj-rasoi", "main");
  if (!data) notFound();

  const supabase = await createClient();
  const { data: tables } = await supabase
    .from("restaurant_tables")
    .select("id, label, pin_required")
    .eq("branch_id", data.branch.id);

  const match = (tables ?? []).find((t) =>
    candidates.includes(t.label.toLowerCase()),
  );

  if (!match) notFound();

  return (
    <CartProvider
      storageKey={`rajrasoi_cart:raj-rasoi:main:${match.id}`}
      restaurantSlug="raj-rasoi"
      branchSlug="main"
      tableId={match.id}
    >
      <CustomerMenu
        restaurant={data.restaurant}
        categories={data.categories}
        tableLabel={match.label}
        branchId={data.branch.id}
        tableId={match.id}
        pinRequired={match.pin_required ?? true}
        theme={data.theme}
      />
    </CartProvider>
  );
}
