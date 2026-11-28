import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { FeedbackHost } from "@/components/ui/feedback";
import { buildJsonLdGraph } from "@/lib/seo_schema_head";

const sansFont = Plus_Jakarta_Sans({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const monoFont = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://axeshub.zainaxes.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Axes Hub (AxesHub) — AI-Powered E-Commerce SaaS Platform",
    template: "%s | Axes Hub",
  },
  description:
    "Build, launch, and scale your online store with Axes Hub (AxesHub). The AI-powered Shopify alternative with instant store generation and 60fps product previews.",
  keywords: [
    "Axes Hub",
    "AxesHub",
    "axeshub",
    "Axes Hub by Zainaxes",
    "Commerce Built In",
    "e-commerce engine",
    "Shopify alternative",
    "AI store builder",
    "zero commission ecommerce",
    "point of sale",
  ],
  manifest: "/site.webmanifest",
  authors: [{ name: "Zain Ul Abidin (Zainaxes)" }],
  creator: "Zain Ul Abidin",
  publisher: "Axes Hub by Zainaxes",
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Axes Hub (AxesHub)",
    title: "Axes Hub (AxesHub) — AI-Powered E-Commerce SaaS Platform",
    description:
      "Build, launch, and scale your online store with Axes Hub (AxesHub). The AI-powered Shopify alternative with instant store generation and 60fps product previews.",
    images: [
      {
        url: "/axes-hub-logo.png",
        width: 1024,
        height: 1024,
        alt: "Axes Hub Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Axes Hub (AxesHub) — AI-Powered E-Commerce SaaS Platform",
    description:
      "Build, launch, and scale your online store with Axes Hub (AxesHub). The AI-powered Shopify alternative with instant store generation and 60fps product previews.",
    images: ["/axes-hub-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.png",
    apple: "/axes-hub-logo.png",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      "name": "Axes Hub",
      "alternateName": ["Axes Hub Commerce", "Axes Hub Operating System"],
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web, Android, Cloud",
      "url": SITE_URL,
      "description":
        "Axes Hub is the unified commerce platform built around your business, not around apps. Features voice-guided store administration in Urdu and English, automated courier logistics dispatch, and Cash-on-Delivery (COD) fraud verification shield.",
      "creator": {
        "@type": "Person",
        "name": "Zain ul Abidin",
        "jobTitle": "Founder & Chief Architect",
      },
      "publisher": {
        "@type": "Organization",
        "name": "Axes Hub",
        "url": SITE_URL,
        "sameAs": [
          "https://www.instagram.com/axeshub",
          "https://www.linkedin.com/in/axeshub",
        ],
      },
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "USD",
        "description": "Free with Early Access and zero platform transaction commission.",
      },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      "name": "Axes Hub",
      "url": SITE_URL,
      "founder": {
        "@type": "Person",
        "name": "Zain ul Abidin",
      },
      "sameAs": [
        "https://www.instagram.com/axeshub",
        "https://www.linkedin.com/in/axeshub",
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sansFont.variable} ${monoFont.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-NP7GRDQQ"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: buildJsonLdGraph("/") }}
        />
      </head>
      <body className="min-h-full flex flex-col antialiased bg-[#FAFAFA] text-[#000000]" suppressHydrationWarning>
        {children}
        <FeedbackHost />
      </body>
    </html>
  );
}
