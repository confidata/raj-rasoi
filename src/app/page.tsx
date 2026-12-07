import Link from "next/link";

import { CartProvider } from "@/components/menu/cart-provider";
import { CustomerMenu } from "@/components/menu/customer-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getMenuData } from "@/lib/menu-data";

export const dynamic = "force-dynamic";

const POLICIES = [
  "Guests are requested to bear with us 15 minutes after placing the order.",
  "Order once placed cannot be cancelled.",
  "Eatables from outside are not allowed.",
  "Right of admission reserved.",
];

export default async function Home() {
  const data = await getMenuData("raj-rasoi", "main");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight">Raj Rasoi</span>
              <Badge variant="outline" className="border-green-600 text-[10px] text-green-700">
                100% Pure Veg
              </Badge>
            </div>
            <span className="text-[11px] text-muted-foreground">By Hotel Brindavan Grand</span>
          </div>

          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/staff">Staff Login</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Manager</Link>
            </Button>
          </nav>
        </div>
      </header>

      <section className="border-b bg-muted/30 px-4 py-6 text-center">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Raj Rasoi Pure Veg Restaurant
          </h1>
          <p className="text-sm text-muted-foreground">
            Good Food Brings People Together · Fresh • Healthy • Delicious
          </p>
        </div>
      </section>

      <main className="flex-1">
        {data ? (
          <CartProvider storageKey="rajrasoi_cart:raj-rasoi:main:general">
            <CustomerMenu
              restaurant={data.restaurant}
              categories={data.categories}
              branchId={data.branch.id}
              pinRequired={false}
              theme={data.theme}
            />
          </CartProvider>
        ) : (
          <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-muted-foreground">
            Menu is being updated. Please check back shortly.
          </div>
        )}
      </main>

      <footer className="border-t bg-muted/20 px-4 py-6 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          <p className="font-medium text-foreground">Restaurant Policies</p>
          <ul className="list-disc space-y-1 pl-4">
            {POLICIES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
