"use client";

import { useMemo, useState } from "react";
import { Plus, Send, Sparkles } from "lucide-react";

import type { MenuItemForCart } from "@/components/menu/add-to-cart-dialog";
import { useCart } from "@/components/menu/cart-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type ChatMessage = {
  id: string;
  sender: "ai" | "user";
  text: string;
  dishes?: Array<{ item: MenuItemForCart; qty: number; reason: string }>;
};

const SIGNATURE_KEYWORDS = [
  "raj rasoi kofta",
  "paneer khajana",
  "paneer butter masala",
  "dahi kabab",
  "paneer tikka",
  "hyderabadi dum biryani",
  "masala dosa",
  "kaju masala",
];

export function AiMenuAssistant({
  items,
  restaurantName,
}: {
  items: MenuItemForCart[];
  restaurantName: string;
}) {
  const { addLine } = useCart();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [members, setMembers] = useState<number | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "ai",
      text: `Namaste! Welcome to ${restaurantName}. How many members are dining today? I can recommend our signature dishes and build your order.`,
    },
  ]);

  const availableItems = useMemo(() => items.filter((i) => i.is_available), [items]);

  function findDish(keyword: string): MenuItemForCart | undefined {
    const k = keyword.toLowerCase();
    return availableItems.find((i) => i.name.toLowerCase().includes(k));
  }

  function addToCart(item: MenuItemForCart, qty: number) {
    const defaultVariant = item.menu_variants?.[0] ?? null;
    addLine({
      itemId: item.id,
      itemName: item.name,
      isVeg: item.is_veg,
      variantId: defaultVariant?.id ?? null,
      variantName: defaultVariant?.name ?? null,
      unitPrice: defaultVariant ? defaultVariant.price : item.base_price,
      addons: [],
      quantity: qty,
      specialInstructions: "",
    });
    setAddedIds((prev) => ({ ...prev, [item.id]: true }));
  }

  function pushReply(userText: string, aiText: string, dishes?: ChatMessage["dishes"]) {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, sender: "user", text: userText },
      { id: `${Date.now()}-a`, sender: "ai", text: aiText, dishes },
    ]);
  }

  function handleSelectMembers(count: number, label: string) {
    setMembers(count);
    const sig = SIGNATURE_KEYWORDS.map(findDish).filter(Boolean) as MenuItemForCart[];
    const starter = sig.find((d) => d.name.toLowerCase().includes("tikka") || d.name.toLowerCase().includes("kabab"));
    const main1 = findDish("raj rasoi kofta") ?? sig[0];
    const main2 = findDish("paneer butter masala") ?? sig[1];
    const roti = findDish("butter naan") ?? findDish("tandoori roti");
    const rice = findDish("hyderabadi dum biryani") ?? findDish("jeera rice");

    const picks: Array<{ item: MenuItemForCart; qty: number; reason: string }> = [];
    if (starter) picks.push({ item: starter, qty: count >= 4 ? 2 : 1, reason: "Popular starter" });
    if (main1) picks.push({ item: main1, qty: 1, reason: "House signature dish" });
    if (count >= 3 && main2) picks.push({ item: main2, qty: 1, reason: "Crowd favorite" });
    if (roti) picks.push({ item: roti, qty: Math.max(2, count * 2), reason: `~2 per person` });
    if (rice) picks.push({ item: rice, qty: 1, reason: "Great to share" });

    pushReply(
      label,
      `For ${label}, here is a balanced meal featuring our signature Raj Rasoi dishes. Want something lighter, breakfast, or spicy instead? Just tap or ask!`,
      picks,
    );
  }

  function handleQuickPrompt(prompt: string) {
    const lower = prompt.toLowerCase();
    if (lower.includes("signature")) {
      const picks = SIGNATURE_KEYWORDS.map(findDish)
        .filter((d): d is MenuItemForCart => Boolean(d))
        .slice(0, 5)
        .map((item) => ({ item, qty: 1, reason: "Chef's Signature" }));
      pushReply(prompt, "Here are our top Raj Rasoi signature dishes:", picks);
      return;
    }
    if (lower.includes("breakfast") || lower.includes("dosa")) {
      const picks = ["masala dosa", "idly", "vada", "chow chow bath", "coffee"]
        .map(findDish)
        .filter((d): d is MenuItemForCart => Boolean(d))
        .slice(0, 4)
        .map((item) => ({ item, qty: 1, reason: "Fresh South Indian" }));
      pushReply(prompt, "Here are our bestselling breakfast & dosa picks:", picks);
      return;
    }
    if (lower.includes("spicy")) {
      const picks = availableItems
        .filter((i) => /kolhapuri|chilli|schezwan|tufani|pepper|65/i.test(i.name))
        .slice(0, 4)
        .map((item) => ({ item, qty: 1, reason: "Spicy favorite" }));
      pushReply(prompt, "If you love spice, try these popular dishes:", picks);
      return;
    }

    // Free-text menu search fallback
    const words = lower.split(/\s+/).filter((w) => w.length >= 3);
    const matches = availableItems
      .filter((i) => words.some((w) => i.name.toLowerCase().includes(w)))
      .slice(0, 5)
      .map((item) => ({ item, qty: 1, reason: "Matches your request" }));

    if (matches.length > 0) {
      pushReply(prompt, `I found ${matches.length} great options for "${prompt}":`, matches);
    } else {
      const fallback = SIGNATURE_KEYWORDS.map(findDish)
        .filter((d): d is MenuItemForCart => Boolean(d))
        .slice(0, 3)
        .map((item) => ({ item, qty: 1, reason: "Chef's recommendation" }));
      pushReply(
        prompt,
        "I couldn't find an exact match, so here are our top Chef's signature picks:",
        fallback,
      );
    }
  }

  return (
    <>
      <div className="fixed bottom-24 left-4 z-40">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="h-12 gap-2 rounded-full px-4 shadow-lg"
        >
          <Sparkles className="size-4" />
          <span className="text-xs font-semibold">Ask AI</span>
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand" />
              Raj Rasoi Menu Assistant
            </DialogTitle>
          </DialogHeader>

          {!members ? (
            <div className="flex flex-wrap gap-2">
              {[
                { count: 1, label: "1 Person" },
                { count: 2, label: "2 Members" },
                { count: 4, label: "3–4 Members" },
                { count: 6, label: "5+ Family" },
              ].map((opt) => (
                <Button
                  key={opt.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleSelectMembers(opt.count, opt.label)}
                  className="text-xs"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {["Signature dishes", "Breakfast & Dosa", "Spicy food"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleQuickPrompt(q)}
                className="rounded-full border px-2.5 py-1 text-xs hover:bg-accent"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto rounded-md border bg-muted/20 p-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-2 ${m.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-3 py-2 text-xs ${
                    m.sender === "user"
                      ? "bg-brand text-brand-foreground"
                      : "border bg-background text-foreground"
                  }`}
                >
                  {m.text}
                </div>
                {m.dishes && m.dishes.length > 0 ? (
                  <div className="flex w-full flex-col gap-1.5">
                    {m.dishes.map(({ item, qty, reason }) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {item.name} {qty > 1 ? `× ${qty}` : ""}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            ₹{item.base_price} · {reason}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={addedIds[item.id] ? "secondary" : "outline"}
                          onClick={() => addToCart(item, qty)}
                          className="h-7 px-2 text-xs"
                        >
                          <Plus className="size-3" />
                          {addedIds[item.id] ? "Added" : "Add"}
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => m.dishes?.forEach((d) => addToCart(d.item, d.qty))}
                      className="mt-1 h-8 text-xs"
                    >
                      Add All Recommended to Cart
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim()) return;
              const q = input.trim();
              setInput("");
              handleQuickPrompt(q);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI (e.g. paneer starter, light meal)…"
              className="text-sm"
            />
            <Button type="submit" size="icon">
              <Send className="size-4" />
            </Button>
          </form>
          {members ? (
            <Badge variant="outline" className="w-fit text-[10px]">
              Group size: {members} {members === 1 ? "person" : "members"}
            </Badge>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
