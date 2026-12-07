"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChefHat, Delete, HandPlatter, ShieldCheck, Wallet } from "lucide-react";

import { staffLogin } from "@/app/actions/staff-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ROLES = [
  { value: "waiter", label: "Waiter", icon: HandPlatter },
  { value: "kitchen", label: "Kitchen", icon: ChefHat },
  { value: "cashier", label: "Cashier", icon: Wallet },
  { value: "manager", label: "Manager", icon: ShieldCheck },
];

const PIN_LENGTH = 4;

export function StaffLoginForm({ defaultRestaurantSlug = "raj-rasoi" }: { defaultRestaurantSlug?: string }) {
  const [state, formAction, isPending] = useActionState(staffLogin, { error: null });
  const [role, setRole] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (pin.length === PIN_LENGTH && role) formRef.current?.requestSubmit();
  }, [pin, role]);

  const [lastError, setLastError] = useState(state.error);
  if (state.error !== lastError) {
    setLastError(state.error);
    if (state.error) setPin("");
  }

  function appendDigit(digit: string) {
    if (pin.length < PIN_LENGTH && !isPending) {
      setPin((prev) => prev + digit);
    }
  }

  function backspace() {
    if (!isPending) {
      setPin((prev) => prev.slice(0, -1));
    }
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Raj Rasoi Staff Login</CardTitle>
        <CardDescription>Choose your role and enter your 4-digit PIN.</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} action={formAction} className="flex flex-col gap-5">
          <input type="hidden" name="restaurantSlug" value={defaultRestaurantSlug} />
          <input type="hidden" name="role" value={role ?? ""} />
          <input type="hidden" name="pin" value={pin} />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROLES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setRole(value)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-medium transition-colors",
                  role === value ? "border-brand bg-brand text-brand-foreground" : "hover:bg-accent",
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex justify-center gap-3 py-1" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "size-3.5 rounded-full border transition-colors",
                  i < pin.length ? "border-brand bg-brand" : "border-muted-foreground/40",
                )}
              />
            ))}
          </div>

          {state.error ? <p className="text-center text-sm text-destructive">{state.error}</p> : null}

          <div className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
              <Button
                key={digit}
                type="button"
                variant="outline"
                size="lg"
                disabled={isPending}
                onClick={() => appendDigit(digit)}
                className="text-lg font-medium"
              >
                {digit}
              </Button>
            ))}
            <div />
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
              onClick={() => appendDigit("0")}
              className="text-lg font-medium"
            >
              0
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isPending || pin.length === 0}
              onClick={backspace}
              aria-label="Backspace"
            >
              <Delete className="size-5" />
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
