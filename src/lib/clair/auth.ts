import { headers } from "next/headers";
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

    // Support both cookie sessions (Web) and Bearer JWTs (Android native app)
    let user = null;
    try {
      const hdrs = await headers();
      const authHeader = hdrs.get("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice("Bearer ".length).trim();
        const { data } = await supabase.auth.getUser(token);
        user = data.user;
      }
    } catch {
      // Outside request header context
    }

    if (!user) {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    }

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
