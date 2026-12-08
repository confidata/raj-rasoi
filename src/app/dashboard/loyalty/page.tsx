import { LoyaltyManager } from "@/components/dashboard/loyalty-manager";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export default async function LoyaltyPage() {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const [{ data: rest }, { data: customers }, { data: lpRows }] = await Promise.all([
    supabase
      .from("restaurants")
      .select("loyalty_stamps_required, loyalty_min_order, loyalty_reward_text")
      .eq("id", restaurant.restaurantId)
      .single(),
    supabase
      .from("customers")
      .select("id, name, phone")
      .eq("restaurant_id", restaurant.restaurantId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("loyalty_points")
      .select("customer_id, points")
      .eq("restaurant_id", restaurant.restaurantId),
  ]);

  const stampsByCustomer = new Map<string, number>(
    (lpRows ?? []).map((r) => [r.customer_id, r.points]),
  );

  const rows = (customers ?? [])
    .map((c) => ({
      customerId: c.id,
      name: c.name,
      phone: c.phone,
      stamps: stampsByCustomer.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.stamps - a.stamps);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Loyalty & Stamp Cards</h1>
        <p className="text-muted-foreground">
          Configure stamp rewards and manage or claim customer stamps.
        </p>
      </div>

      <LoyaltyManager
        settings={{
          stampsRequired: rest?.loyalty_stamps_required ?? 5,
          minOrder: rest?.loyalty_min_order ?? 200,
          rewardText: rest?.loyalty_reward_text ?? "₹100 Off on your next order",
        }}
        customers={rows}
      />
    </div>
  );
}
