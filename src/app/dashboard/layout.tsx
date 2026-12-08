import Link from "next/link";

import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { Button } from "@/components/ui/button";
import { requireCurrentRestaurant } from "@/lib/restaurant";
import { signOutOwner } from "@/app/actions/auth";

const MOBILE_LINKS = [
  { href: "/dashboard", label: "Overview", ownerOnly: false },
  { href: "/dashboard/orders", label: "Orders", ownerOnly: false },
  { href: "/dashboard/tables", label: "Tables", ownerOnly: false },
  { href: "/dashboard/menu", label: "Menu", ownerOnly: false },
  { href: "/dashboard/offers", label: "Offers", ownerOnly: false },
  { href: "/dashboard/loyalty", label: "Loyalty", ownerOnly: false },
  { href: "/dashboard/staff", label: "Staff", ownerOnly: false },
  { href: "/dashboard/analytics", label: "Analytics", ownerOnly: true },
  { href: "/dashboard/qr", label: "QR Codes", ownerOnly: false },
  { href: "/dashboard/settings", label: "Settings", ownerOnly: false },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const restaurant = await requireCurrentRestaurant();
  const visibleMobile = MOBILE_LINKS.filter(
    (l) => !l.ownerOnly || restaurant.role === "owner",
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Link href="/dashboard" className="font-semibold">
            Raj Rasoi
          </Link>
          <form action={signOutOwner}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto border-t px-3 py-2">
          {visibleMobile.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium hover:bg-accent"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <aside className="hidden w-64 shrink-0 border-r p-4 md:flex md:flex-col md:justify-between">
        <div>
          <Link href="/dashboard" className="mb-6 block px-3 text-lg font-semibold">
            Raj Rasoi
          </Link>
          <SidebarNav role={restaurant.role} />
        </div>
        <div className="border-t pt-4">
          <p className="truncate px-3 text-sm font-medium">{restaurant.restaurantName}</p>
          <p className="px-3 text-xs text-muted-foreground capitalize">{restaurant.role}</p>
          <form action={signOutOwner} className="mt-2 px-3">
            <Button type="submit" variant="ghost" size="sm" className="w-full justify-start px-0">
              Sign out
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
