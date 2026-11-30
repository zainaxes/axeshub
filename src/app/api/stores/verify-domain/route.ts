import { NextRequest, NextResponse } from "next/server";
import dns from "dns/promises";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const VerifySchema = z.object({
  domain: z.string().min(3).max(253),
  token: z.string().min(12).max(128),
  method: z.enum(["meta", "dns_txt", "well_known"]),
});

async function verifyMetaTag(domain: string, token: string): Promise<boolean> {
  const res = await fetch(`https://${domain}`, {
    headers: { "User-Agent": "AxesHub-Verifier/1.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return false;
  const html = await res.text();
  const regex = new RegExp(
    `<meta[^>]+name=["']site-verification["'][^>]+content=["']${token}["']`,
    "i"
  );
  const regexRev = new RegExp(
    `<meta[^>]+content=["']${token}["'][^>]+name=["']site-verification["']`,
    "i"
  );
  return regex.test(html) || regexRev.test(html);
}

async function verifyWellKnown(domain: string, token: string): Promise<boolean> {
  const res = await fetch(`https://${domain}/.well-known/verification.txt`, {
    headers: { "User-Agent": "AxesHub-Verifier/1.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return false;
  const text = (await res.text()).trim();
  return text === token;
}

async function verifyDnsTxt(domain: string, token: string): Promise<boolean> {
  const records = await dns.resolveTxt(domain);
  return records.some((chunks) => chunks.join("").trim() === token);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { domain, token, method } = parsed.data;
    const cleanDomain = domain.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

    let verified = false;
    if (method === "meta") {
      verified = await verifyMetaTag(cleanDomain, token);
    } else if (method === "well_known") {
      verified = await verifyWellKnown(cleanDomain, token);
    } else {
      verified = await verifyDnsTxt(cleanDomain, token);
    }

    return NextResponse.json({
      ok: true,
      verified,
      domain: cleanDomain,
      method,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        verified: false,
        error: error instanceof Error ? error.message : "Verification failed",
      },
      { status: 500 }
    );
  }
}
