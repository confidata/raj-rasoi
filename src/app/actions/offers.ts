"use server";

import { revalidatePath } from "next/cache";

import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export type OfferActionState = { error: string | null };

export async function createCouponOffer(
  _prevState: OfferActionState,
  formData: FormData,
): Promise<OfferActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const type = String(formData.get("type") ?? "percentage");
  const value = Number(formData.get("value"));
  const minOrder = Number(formData.get("minOrder") ?? 0) || null;

  if (!name) return { error: "Offer name is required." };
  if (!code || !/^[A-Z0-9]{3,20}$/.test(code)) {
    return { error: "Coupon code must be 3–20 letters/numbers (no spaces)." };
  }
  if (!Number.isFinite(value) || value <= 0) {
    return { error: "Discount value must be greater than 0." };
  }
  if (type === "percentage" && value > 90) {
    return { error: "Percentage discount cannot exceed 90%." };
  }

  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: offer, error: offerErr } = await supabase
    .from("offers")
    .insert({
      restaurant_id: restaurant.restaurantId,
      name,
      type: type === "flat" ? "flat" : "percentage",
      percentage_value: type === "percentage" ? value : null,
      flat_value: type === "flat" ? value : null,
      min_order_value: minOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (offerErr || !offer) {
    return { error: offerErr?.message ?? "Could not create offer." };
  }

  const { error: couponErr } = await supabase.from("coupons").insert({
    restaurant_id: restaurant.restaurantId,
    offer_id: offer.id,
    code,
    is_active: true,
  });

  if (couponErr) {
    return { error: couponErr.message };
  }

  revalidatePath("/dashboard/offers");
  return { error: null };
}
