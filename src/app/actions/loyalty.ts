"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export type LoyaltySettingsState = { error: string | null; savedAt?: number };

export async function updateLoyaltySettings(
  _prev: LoyaltySettingsState,
  formData: FormData,
): Promise<LoyaltySettingsState> {
  const stampsRequired = Number(formData.get("stampsRequired"));
  const minOrder = Number(formData.get("minOrder"));
  const rewardText = String(formData.get("rewardText") ?? "").trim();

  if (!Number.isInteger(stampsRequired) || stampsRequired < 1 || stampsRequired > 50) {
    return { error: "Stamps required must be between 1 and 50." };
  }
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    return { error: "Minimum order must be 0 or greater." };
  }
  if (!rewardText) {
    return { error: "Reward description is required." };
  }

  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { error } = await supabase
    .from("restaurants")
    .update({
      loyalty_stamps_required: stampsRequired,
      loyalty_min_order: Math.round(minOrder),
      loyalty_reward_text: rewardText,
    })
    .eq("id", restaurant.restaurantId);

  if (error) return { error: error.message };

  revalidateTag("menu", "max");
  revalidatePath("/dashboard/loyalty");
  return { error: null, savedAt: Date.now() };
}

export async function adjustCustomerStamps(customerId: string, delta: number) {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("loyalty_points")
    .select("id, points")
    .eq("restaurant_id", restaurant.restaurantId)
    .eq("customer_id", customerId)
    .maybeSingle();

  if (existing) {
    const next = Math.max(0, existing.points + delta);
    await supabase.from("loyalty_points").update({ points: next }).eq("id", existing.id);
  } else if (delta > 0) {
    await supabase.from("loyalty_points").insert({
      restaurant_id: restaurant.restaurantId,
      customer_id: customerId,
      points: delta,
    });
  }

  revalidatePath("/dashboard/loyalty");
}
