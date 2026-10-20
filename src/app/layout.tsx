import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://zedot.app"),
  title: {
    default: "ZEDOT — Commerce, Built In.",
    template: "%s | ZEDOT",
  },
  description:
    "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps. ZEDOT is the unified commerce operating system for modern brands, multi-channel retailers, and direct-to-consumer enterprises.",
  keywords: [
    "ZEDOT",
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
  authors: [{ name: "ZEDOT" }],
  creator: "ZEDOT",
  publisher: "ZEDOT",
  alternates: {
    canonical: "https://zedot.app",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://zedot.app",
    siteName: "ZEDOT — Commerce, Built In.",
    title: "ZEDOT — Commerce, Built In.",
    description:
      "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps.",
    images: [
      {
        url: "/zedot-logo.png",
        width: 1024,
        height: 1024,
        alt: "ZEDOT Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZEDOT — Commerce, Built In.",
    description:
      "Why Buy What Should Be Built In? Built Around Your Business. Not Around Apps.",
    images: ["/zedot-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.png",
    apple: "/zedot-logo.png",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "https://zedot.store/#software",
      "name": "ZEDOT",
      "alternateName": ["ZEDOT Commerce", "ZEDOT Commerce Engine"],
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web, Android, Cloud",
      "url": "https://zedot.store",
      "description":
        "Why Buy What Should Be Built In? ZEDOT is the unified commerce platform built around your business, not around apps. Features voice-guided store administration in Urdu and English, automated courier logistics dispatch (Trax, Leopards, TCS, PostEx), and Cash-on-Delivery (COD) fraud verification shield.",
      "creator": {
        "@type": "Person",
        "name": "Zain ul Abidin",
        "jobTitle": "Founder & Chief Architect",
      },
      "publisher": {
        "@type": "Organization",
        "name": "ZEDOT",
        "url": "https://zedot.store",
        "sameAs": [
          "https://github.com/veuo-labs/zainaxes-engine",
          "https://www.instagram.com/zedot",
          "https://www.linkedin.com/in/zedot",
        ],
      },
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "PKR",
        "description": "Zero platform transaction commission for merchants.",
      },
    },
    {
      "@type": "Organization",
      "@id": "https://zedot.store/#organization",
      "name": "ZEDOT",
      "url": "https://zedot.store",
      "founder": {
        "@type": "Person",
        "name": "Zain ul Abidin",
      },
      "sameAs": [
        "https://github.com/veuo-labs/zainaxes-engine",
        "https://www.instagram.com/zainaxes",
        "https://www.linkedin.com/in/zainaxes",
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
    <html lang="en" className={`${geistSans.variable} h-full`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col antialiased">
        {children}
      </body>
    </html>
  );
}
