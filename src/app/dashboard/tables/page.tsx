import { AutoRefresh } from "@/components/auto-refresh";
import { AddTableForm } from "@/components/dashboard/add-table-form";
import { TablesPinGrid } from "@/components/dashboard/tables-pin-grid";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { createClient } from "@/lib/supabase/server";

export default async function TablesPage() {
  const restaurant = await requireCurrentRestaurant();
  const supabase = await createClient();

  const { data: branches } = await supabase
    .from("branches")
    .select("id, name")
    .eq("restaurant_id", restaurant.restaurantId)
    .order("name");

  const { data: tables } = await supabase
    .from("restaurant_tables")
    .select("id, label, status, updated_at, table_pin, pin_required, branches!inner(id, name, restaurant_id)")
    .eq("branches.restaurant_id", restaurant.restaurantId)
    .order("updated_at", { ascending: false });

  const sortedTables = [...(tables ?? [])].sort((a, b) => {
    const aActive = a.status !== "available" ? 0 : 1;
    const bActive = b.status !== "available" ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh intervalMs={8000} />
      <div>
        <h1 className="text-2xl font-semibold">Tables</h1>
        <p className="text-muted-foreground">Manage tables across your branches.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a table</CardTitle>
        </CardHeader>
        <CardContent>
          {branches && branches.length > 0 ? (
            <AddTableForm branches={branches} />
          ) : (
            <p className="text-sm text-muted-foreground">Create a branch first.</p>
          )}
        </CardContent>
      </Card>

      <TablesPinGrid
        tables={sortedTables.map((table) => ({
          id: table.id,
          label: table.label,
          status: table.status,
          table_pin: table.table_pin,
          pin_required: table.pin_required,
          branchName: (table.branches as unknown as { name: string }).name,
        }))}
      />
    </div>
  );
}
