"use client";

import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

export type KeyFilterChoice = "tables" | "rooms" | "both" | "";

const STORAGE_KEY = "thaliq_pin_location_filter";
const CHANGE_EVENT = "thaliq-pin-location-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getSnapshot(): KeyFilterChoice {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "tables" || saved === "rooms" || saved === "both") return saved;
  } catch {
    // Ignore storage access errors in private browsing.
  }
  return "";
}

function getServerSnapshot(): KeyFilterChoice {
  return "";
}

export function useSavedKeyFilter(): [KeyFilterChoice, (choice: "tables" | "rooms" | "both") => void] {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function setChoice(choice: "tables" | "rooms" | "both") {
    try {
      window.localStorage.setItem(STORAGE_KEY, choice);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Ignore storage access errors.
    }
  }

  return [value, setChoice];
}

export function matchesKeyLocation(label: string, filter: KeyFilterChoice): boolean {
  if (!filter) return false;
  const lower = label.toLowerCase();
  if (filter === "rooms") return lower.startsWith("room");
  if (filter === "tables") return !lower.startsWith("room");
  return true;
}

export function PinLocationBar({
  value,
  onChange,
}: {
  value: KeyFilterChoice;
  onChange: (choice: "tables" | "rooms" | "both") => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
      <span className="text-xs font-medium text-muted-foreground">
        Show Keys (saved automatically):
      </span>
      <Button
        type="button"
        size="sm"
        variant={value === "tables" ? "default" : "outline"}
        onClick={() => onChange("tables")}
      >
        Restaurant Keys Only
      </Button>
      <Button
        type="button"
        size="sm"
        variant={value === "rooms" ? "default" : "outline"}
        onClick={() => onChange("rooms")}
      >
        Hotel Keys Only
      </Button>
      <Button
        type="button"
        size="sm"
        variant={value === "both" ? "default" : "outline"}
        onClick={() => onChange("both")}
      >
        Both (Restaurant & Hotel)
      </Button>
    </div>
  );
}
