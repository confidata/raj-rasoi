import { AddCategoryForm } from "@/components/dashboard/add-category-form";
import { AddItemForm } from "@/components/dashboard/add-item-form";
import { MenuFilterList } from "@/components/dashboard/menu-filter-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export default async function MenuPage() {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from("menu_categories")
    .select("id, name, menu_items(id, name, base_price, is_veg, is_available, image_url)")
    .eq("restaurant_id", restaurant.restaurantId)
    .order("sort_order");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Menu</h1>
        <p className="text-muted-foreground">Categories, items, stock status and pricing.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add a category</CardTitle>
          </CardHeader>
          <CardContent>
            <AddCategoryForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add an item</CardTitle>
          </CardHeader>
          <CardContent>
            {categories && categories.length > 0 ? (
              <AddItemForm categories={categories} restaurantId={restaurant.restaurantId} />
            ) : (
              <p className="text-sm text-muted-foreground">Create a category first.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <MenuFilterList categories={categories ?? []} />
    </div>
  );
}
