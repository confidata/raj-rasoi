"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Table2,
  UtensilsCrossed,
  Tag,
  Users,
  BarChart3,
  QrCode,
  Palette,
  Settings,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, ownerOnly: false },
  { href: "/dashboard/orders", label: "Orders", icon: ClipboardList, ownerOnly: false },
  { href: "/dashboard/tables", label: "Tables", icon: Table2, ownerOnly: false },
  { href: "/dashboard/menu", label: "Menu", icon: UtensilsCrossed, ownerOnly: false },
  { href: "/dashboard/offers", label: "Offers", icon: Tag, ownerOnly: false },
  { href: "/dashboard/branding", label: "Branding", icon: Palette, ownerOnly: false },
  { href: "/dashboard/staff", label: "Staff", icon: Users, ownerOnly: false },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, ownerOnly: true },
  { href: "/dashboard/qr", label: "QR Codes", icon: QrCode, ownerOnly: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, ownerOnly: false },
];

export function SidebarNav({ role = "owner" }: { role?: string }) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || role === "owner");

  return (
    <nav className="flex flex-col gap-1">
      {visibleItems.map(({ href, label, icon: Icon }) => {
        const isActive = href === "/dashboard" ? pathname === href : pathname.startsWith(href);

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
