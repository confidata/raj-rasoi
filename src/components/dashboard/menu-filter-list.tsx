"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { ToggleItemAvailability } from "@/components/dashboard/toggle-item-availability";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type MenuCategory = {
  id: string;
  name: string;
  menu_items: Array<{
    id: string;
    name: string;
    base_price: number;
    is_veg: boolean;
    is_available: boolean;
    image_url: string | null;
  }>;
};

export function MenuFilterList({ categories }: { categories: MenuCategory[] }) {
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "sold_out">("all");
  const [sortBy, setSortBy] = useState<"default" | "price_asc" | "price_desc" | "name">("default");

  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    return categories
      .map((cat) => {
        let items = cat.menu_items.filter((item) => {
          const matchesQuery = !q || item.name.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q);
          const matchesStock =
            stockFilter === "all" ||
            (stockFilter === "in_stock" && item.is_available) ||
            (stockFilter === "sold_out" && !item.is_available);
          return matchesQuery && matchesStock;
        });

        if (sortBy === "price_asc") items = [...items].sort((a, b) => a.base_price - b.base_price);
        else if (sortBy === "price_desc") items = [...items].sort((a, b) => b.base_price - a.base_price);
        else if (sortBy === "name") items = [...items].sort((a, b) => a.name.localeCompare(b.name));

        return { ...cat, menu_items: items };
      })
      .filter((cat) => cat.menu_items.length > 0 || (!q && stockFilter === "all"));
  }, [categories, q, stockFilter, sortBy]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu item or category…"
            className="pl-9"
          />
        </div>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
          aria-label="Filter stock"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">Stock: All</option>
          <option value="in_stock">In Stock Only</option>
          <option value="sold_out">Sold Out Only</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort menu items"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="default">Sort: Category Order</option>
          <option value="price_asc">Sort: Price Low → High</option>
          <option value="price_desc">Sort: Price High → Low</option>
          <option value="name">Sort: Name A–Z</option>
        </select>
      </div>

      {filtered.map((category) => (
        <Card key={category.id}>
          <CardHeader>
            <CardTitle className="text-base">{category.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {category.menu_items.length === 0 && (
              <p className="text-sm text-muted-foreground">No items yet.</p>
            )}
            {category.menu_items.map((item) => (
              <div key={item.id} className="flex items-center justify-between border-b py-2 last:border-0">
                <div className="flex items-center gap-3">
                  {item.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt=""
                      className="size-10 shrink-0 rounded-md border object-cover"
                    />
                  ) : (
                    <div className="size-10 shrink-0 rounded-md border border-dashed" />
                  )}
                  <span
                    className={`size-2.5 rounded-sm border ${item.is_veg ? "border-green-600 bg-green-600" : "border-red-600 bg-red-600"}`}
                  />
                  <span>{item.name}</span>
                  {!item.is_available && <Badge variant="destructive">Sold Out</Badge>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">₹{item.base_price}</span>
                  <ToggleItemAvailability itemId={item.id} isAvailable={item.is_available} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      {filtered.length === 0 && (
        <p className="text-sm text-muted-foreground">No matching items found.</p>
      )}
    </div>
  );
}
