import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const MAX_ATTEMPTS = 10;
const LOCK_MINUTES = 15;

type RateState = {
  attempts: number;
  lockedUntil: number;
};

function secret(): string {
  return process.env.STAFF_SESSION_SECRET || "fallback-dev-secret";
}

function sign(state: RateState): string {
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function parse(token: string | undefined): RateState {
  if (!token) return { attempts: 0, lockedUntil: 0 };
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return { attempts: 0, lockedUntil: 0 };
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { attempts: 0, lockedUntil: 0 };
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as RateState;
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

export async function checkPinLockout(cookieKey: string): Promise<string | null> {
  const store = await cookies();
  const state = parse(store.get(cookieKey)?.value);
  if (state.lockedUntil > Date.now()) {
    const minsLeft = Math.ceil((state.lockedUntil - Date.now()) / 60000);
    return `Too many wrong PIN attempts. Try again in ${minsLeft} minute${minsLeft > 1 ? "s" : ""}.`;
  }
  return null;
}

export async function recordPinFailure(cookieKey: string): Promise<string> {
  const store = await cookies();
  const prev = parse(store.get(cookieKey)?.value);
  const baseAttempts = prev.lockedUntil > Date.now() ? MAX_ATTEMPTS : prev.attempts;
  const attempts = baseAttempts + 1;
  const lockedUntil = attempts >= MAX_ATTEMPTS ? Date.now() + LOCK_MINUTES * 60 * 1000 : 0;

  store.set(cookieKey, sign({ attempts: lockedUntil ? 0 : attempts, lockedUntil }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: LOCK_MINUTES * 60,
  });

  if (lockedUntil) {
    return `Too many wrong PIN attempts (10). Locked for ${LOCK_MINUTES} minutes.`;
  }
  const remaining = MAX_ATTEMPTS - attempts;
  return `Invalid PIN. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`;
}

export async function clearPinFailures(cookieKey: string) {
  const store = await cookies();
  store.delete(cookieKey);
}
