"use client";

import { useState, useTransition } from "react";
import { Check, Droplets, HandPlatter, MessageSquarePlus, Sparkles } from "lucide-react";

import { requestWaiterAssistance } from "@/app/actions/waiter-requests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TABLE_REQUESTS = [
  { key: "water", type: "water", label: "Water", note: undefined, icon: Droplets },
  { key: "finger_bowl", type: "other", label: "Finger Bowl", note: "Finger Bowl", icon: Sparkles },
  { key: "tissue", type: "other", label: "Tissue", note: "Tissue", icon: Sparkles },
  { key: "table_clean", type: "other", label: "Table Clean", note: "Table Clean", icon: Sparkles },
  { key: "call_waiter", type: "call_waiter", label: "Call Waiter", note: undefined, icon: HandPlatter },
] as const;

const ROOM_REQUESTS = [
  { key: "water", type: "water", label: "Water", note: undefined, icon: Droplets },
  { key: "room_clean", type: "other", label: "Room Clean", note: "Room Clean", icon: Sparkles },
  { key: "towel", type: "other", label: "Towel", note: "Towel", icon: Sparkles },
  { key: "call_waiter", type: "call_waiter", label: "Call Staff", note: undefined, icon: HandPlatter },
] as const;

export function QuickServiceButtons({
  branchId,
  tableId,
  isRoom = false,
}: {
  branchId: string;
  tableId: string;
  isRoom?: boolean;
}) {
  const [sentKey, setSentKey] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const items = isRoom ? ROOM_REQUESTS : TABLE_REQUESTS;

  function handleSend(key: string, type: string, note?: string) {
    startTransition(async () => {
      const res = await requestWaiterAssistance(branchId, tableId, type, note);
      if (!res.error) {
        setSentKey(key);
        if (key === "custom") setCustomNote("");
        setTimeout(() => setSentKey(null), 2500);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((item) => {
          const Icon = sentKey === item.key ? Check : item.icon;
          return (
            <Button
              key={item.key}
              type="button"
              variant={sentKey === item.key ? "secondary" : "outline"}
              size="sm"
              disabled={isPending}
              onClick={() => handleSend(item.key, item.type, item.note)}
              className="text-xs"
            >
              <Icon className="size-3.5" />
              {sentKey === item.key ? "Sent!" : item.label}
            </Button>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!customNote.trim()) return;
          handleSend("custom", "other", customNote.trim());
        }}
        className="flex gap-2"
      >
        <Input
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder={isRoom ? "Custom room request (e.g. extra pillow)…" : "Custom request (e.g. extra spoons)…"}
          className="h-8 text-xs"
        />
        <Button type="submit" size="sm" variant="outline" disabled={isPending || !customNote.trim()} className="h-8 text-xs">
          <MessageSquarePlus className="size-3.5" />
          {sentKey === "custom" ? "Sent!" : "Send"}
        </Button>
      </form>
    </div>
  );
}
