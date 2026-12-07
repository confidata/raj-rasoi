"use client";

import { useState, useTransition } from "react";
import { Bell } from "lucide-react";

import { requestWaiterAssistance } from "@/app/actions/waiter-requests";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const TABLE_OPTIONS = [
  { type: "water", label: "Water", note: undefined },
  { type: "other", label: "Finger Bowl", note: "Finger Bowl" },
  { type: "other", label: "Tissue", note: "Tissue" },
  { type: "other", label: "Table Clean", note: "Table Clean" },
  { type: "call_waiter", label: "Call Waiter", note: undefined },
  { type: "bill", label: "Request Bill", note: undefined },
];

const ROOM_OPTIONS = [
  { type: "water", label: "Water", note: undefined },
  { type: "other", label: "Room Clean", note: "Room Clean" },
  { type: "other", label: "Towel", note: "Towel" },
  { type: "call_waiter", label: "Call Staff", note: undefined },
];

export function WaiterRequestButton({
  branchId,
  tableId,
  isRoom = false,
}: {
  branchId: string;
  tableId: string;
  isRoom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const options = isRoom ? ROOM_OPTIONS : TABLE_OPTIONS;

  function send(type: string, note?: string) {
    startTransition(async () => {
      const result = await requestWaiterAssistance(branchId, tableId, type, note);
      if (!result.error) {
        setSent(note ?? type);
        setCustomNote("");
        setTimeout(() => {
          setOpen(false);
          setSent(null);
        }, 1200);
      }
    });
  }

  return (
    <>
      <div className="fixed bottom-24 right-4 z-40">
        <Button variant="outline" size="icon" className="size-12 rounded-full shadow-lg" onClick={() => setOpen(true)}>
          <Bell className="size-5" />
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Need something?</DialogTitle>
          </DialogHeader>
          {sent ? (
            <p className="text-sm text-brand">Request sent — staff have been notified.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                {options.map((option) => (
                  <Button
                    key={option.label}
                    variant="outline"
                    disabled={isPending}
                    onClick={() => send(option.type, option.note)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customNote.trim()) return;
                  send("other", customNote.trim());
                }}
                className="flex gap-2 border-t pt-3"
              >
                <Input
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Type custom request…"
                />
                <Button type="submit" disabled={isPending || !customNote.trim()}>
                  Send
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
