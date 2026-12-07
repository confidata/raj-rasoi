"use client";

import { useActionState } from "react";

import { createCouponOffer } from "@/app/actions/offers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddOfferForm() {
  const [state, formAction, isPending] = useActionState(createCouponOffer, { error: null });

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="offerName">Offer Name</Label>
        <Input id="offerName" name="name" placeholder="10% Off Dining" required className="w-44" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="couponCode">Coupon Code</Label>
        <Input id="couponCode" name="code" placeholder="RAJ10" required className="w-32 uppercase" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="offerType">Type</Label>
        <select
          id="offerType"
          name="type"
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
        >
          <option value="percentage">Percentage (%)</option>
          <option value="flat">Flat (₹)</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="offerValue">Value</Label>
        <Input id="offerValue" name="value" type="number" min="1" placeholder="10" required className="w-24" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="minOrder">Min Order (₹)</Label>
        <Input id="minOrder" name="minOrder" type="number" min="0" placeholder="200" className="w-28" />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creating…" : "Create Coupon"}
      </Button>
      {state.error ? <p className="w-full text-sm text-destructive">{state.error}</p> : null}
    </form>
  );
}
