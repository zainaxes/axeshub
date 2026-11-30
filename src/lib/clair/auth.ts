import { createClient } from "@/lib/supabase/server";

export const CLAIR_OWNER_EMAIL = (
  process.env.CLAIR_OWNER_EMAIL || "info.zainaxes@gmail.com"
).toLowerCase();

export function isClairOwner(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === CLAIR_OWNER_EMAIL);
}

export async function requireClairOwner(): Promise<
  | { authorized: true; email: string }
  | { authorized: false; status: number; error: string }
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { authorized: false, status: 401, error: "Unauthorized" };
    }

    if (!isClairOwner(user.email)) {
      return { authorized: false, status: 403, error: "Forbidden: Owner only" };
    }

    return { authorized: true, email: user.email! };
  } catch {
    return { authorized: false, status: 401, error: "Authentication failed" };
  }
}
