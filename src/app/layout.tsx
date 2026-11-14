import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { FeedbackHost } from "@/components/ui/feedback";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://axeshub.zainaxes.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Axes Hub — Commerce, Built In.",
    template: "%s | Axes Hub",
  },
  description:
    "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps. Axes Hub is the unified commerce operating system for modern brands, multi-channel retailers, and direct-to-consumer enterprises.",
  keywords: [
    "Axes Hub",
    "Commerce Built In",
    "Why Buy What Should Be Built In",
    "Built Around Your Business Not Around Apps",
    "e-commerce engine",
    "commerce operating system",
    "headless commerce",
    "Shopify alternative",
    "zero commission ecommerce",
    "point of sale",
  ],
  authors: [{ name: "Axes Hub" }],
  creator: "Axes Hub",
  publisher: "Axes Hub",
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Axes Hub — Commerce, Built In.",
    title: "Axes Hub — Commerce, Built In.",
    description:
      "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps.",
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
    title: "Axes Hub — Commerce, Built In.",
    description:
      "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col antialiased bg-[#c8c2cf] text-[#000000]" suppressHydrationWarning>
        {children}
        <FeedbackHost />
      </body>
    </html>
  );
}
