import { AddOfferForm } from "@/components/dashboard/add-offer-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export default async function OffersPage() {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: offers } = await supabase
    .from("offers")
    .select("id, name, type, percentage_value, flat_value, min_order_value, is_active, coupons(code, times_used)")
    .eq("restaurant_id", restaurant.restaurantId)
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Offers & Coupons</h1>
        <p className="text-muted-foreground">
          Create percentage or flat discount coupon codes that customers can apply at checkout.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create a coupon offer</CardTitle>
        </CardHeader>
        <CardContent>
          <AddOfferForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your offers</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(offers ?? []).map((offer) => {
            const coupon = (offer.coupons as unknown as Array<{ code: string; times_used: number }> | null)?.[0];
            return (
              <div key={offer.id} className="flex items-center justify-between border-b py-2 last:border-0">
                <div>
                  <p className="font-medium">
                    {offer.name}
                    {coupon ? <span className="ml-2 font-mono text-xs text-brand">[{coupon.code}]</span> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {offer.type === "percentage" ? `${offer.percentage_value}% off` : `₹${offer.flat_value} off`}
                    {offer.min_order_value ? ` · Min ₹${offer.min_order_value}` : ""}
                    {coupon ? ` · Used ${coupon.times_used} times` : ""}
                  </p>
                </div>
                <Badge variant={offer.is_active ? "brand" : "outline"}>
                  {offer.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
            );
          })}
          {(!offers || offers.length === 0) && (
            <p className="text-sm text-muted-foreground">No offers yet. Create your first coupon above!</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
