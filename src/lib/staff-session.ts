import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type StaffSession = {
  staffId: string;
  restaurantId: string;
  branchId: string | null;
  role: "owner" | "manager" | "waiter" | "kitchen" | "cashier";
  name: string;
};

export const STAFF_SESSION_COOKIE = "thaliq_staff_session";

export function staffCookieName(role: string): string {
  return `thaliq_staff_${role}`;
}

function secret(): string {
  const value = process.env.STAFF_SESSION_SECRET;
  if (!value) {
    throw new Error("STAFF_SESSION_SECRET is not configured");
  }
  return value;
}

/** Signs a staff session into an opaque cookie value: base64(payload).hmac */
export function signStaffSession(session: StaffSession): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

/** Verifies and decodes a staff session cookie value. Returns null if invalid. */
export function verifyStaffSession(token: string | undefined): StaffSession | null {
  if (!token) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

/** Reads and verifies the role-specific staff session cookie; redirects to /staff if missing/invalid. */
export async function requireStaffSession(
  expectedRole: "waiter" | "kitchen" | "cashier" | "manager",
): Promise<StaffSession> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(staffCookieName(expectedRole))?.value ??
    cookieStore.get(STAFF_SESSION_COOKIE)?.value;
  const session = verifyStaffSession(token);

  if (!session || session.role !== expectedRole) {
    redirect("/staff");
  }

  return session;
}

/** Allows any of the specified staff roles (checks role-specific cookies). */
export async function requireAnyStaffSession(
  allowedRoles: Array<"waiter" | "kitchen" | "cashier" | "manager">,
): Promise<StaffSession> {
  const cookieStore = await cookies();
  for (const role of allowedRoles) {
    const token = cookieStore.get(staffCookieName(role))?.value;
    const session = verifyStaffSession(token);
    if (session && session.role === role) {
      return session;
    }
  }
  const fallback = verifyStaffSession(cookieStore.get(STAFF_SESSION_COOKIE)?.value);
  if (fallback && allowedRoles.includes(fallback.role as "waiter" | "kitchen" | "cashier" | "manager")) {
    return fallback;
  }
  redirect("/staff");
}
