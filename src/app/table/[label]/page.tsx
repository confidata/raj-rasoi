import { notFound } from "next/navigation";

import { CartProvider } from "@/components/menu/cart-provider";
import { CustomerMenu } from "@/components/menu/customer-menu";
import { getMenuData } from "@/lib/menu-data";
import { createClient } from "@/lib/supabase/server";

function normalizeLookup(raw: string): string[] {
  const clean = decodeURIComponent(raw).trim().toLowerCase();
  const candidates = new Set<string>([clean]);
  if (clean.startsWith("table")) {
    candidates.add(`t${clean.slice(5).replace(/^[-_\s]+/, "")}`);
  }
  if (clean.startsWith("room")) {
    candidates.add(`room ${clean.slice(4).replace(/^[-_\s]+/, "")}`);
  }
  return [...candidates];
}

export default async function ShortTableMenuPage({
  params,
}: {
  params: Promise<{ label: string }>;
}) {
  const { label } = await params;
  const data = await getMenuData("raj-rasoi", "main");
  if (!data) notFound();

  const supabase = await createClient();
  const { data: tables } = await supabase
    .from("restaurant_tables")
    .select("id, label, pin_required")
    .eq("branch_id", data.branch.id);

  const candidates = normalizeLookup(label);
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
