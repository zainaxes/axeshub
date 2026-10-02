import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://zedwix-engine.vercel.app"),
  title: {
    default: "ZedHub — Unified E-Commerce Operating System & Commerce Engine",
    template: "%s | ZedHub",
  },
  description:
    "ZedHub (formerly Zedwix Engine) is the unified e-commerce infrastructure for modern brands, high-growth direct-to-consumer enterprises, and omni-channel retailers. Powered by MedusaJS v2, Zed AI Urdu & English Voice Assistant, automated courier dispatches (Trax & Leopards), and 0% platform commission.",
  keywords: [
    "ZedHub",
    "Zedwix Engine",
    "zedwix-engine",
    "Zedwix",
    "Zain ul Abidin",
    "e-commerce engine",
    "commerce operating system",
    "headless commerce",
    "Urdu voice assistant",
    "Trax courier API",
    "Leopards courier integration",
    "zero commission ecommerce",
    "Pakistan ecommerce platform",
    "DTC retail software",
  ],
  authors: [{ name: "Zain ul Abidin" }, { name: "Zedwix", url: "https://zedwix.com" }],
  creator: "Zain ul Abidin",
  publisher: "Zedwix",
  alternates: {
    canonical: "https://zedwix-engine.vercel.app",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://zedwix-engine.vercel.app",
    siteName: "ZedHub (Powered by Zedwix)",
    title: "ZedHub — Unified E-Commerce Operating System",
    description:
      "Enterprise e-commerce operating system for modern brands. Voice-guided order management, zero-click courier dispatch, and zero platform commission.",
    images: [
      {
        url: "/6995302bd78651f6cf0f7066/69a62eb04a9ed9a25f485453_open-graph-image.jpg",
        width: 1200,
        height: 630,
        alt: "ZedHub Commerce OS",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZedHub — Unified E-Commerce Operating System",
    description:
      "Enterprise e-commerce operating system for modern brands. Voice-guided order management, automated courier dispatch, and zero platform commission.",
    creator: "@zedwix",
    images: ["/6995302bd78651f6cf0f7066/69a62eb04a9ed9a25f485453_open-graph-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "https://zedwix-engine.vercel.app/#software",
      "name": "ZedHub",
      "alternateName": ["Zedwix Engine", "zedwix-engine", "ZedHub Commerce Engine"],
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web, Android, Cloud",
      "url": "https://zedwix-engine.vercel.app",
      "description":
        "Unified high-performance e-commerce operating system and headless commerce infrastructure for modern independent brands, high-growth direct-to-consumer (DTC) enterprises, and omni-channel retailers. Features voice-guided store administration in Urdu and English, automated courier logistics dispatch (Trax, Leopards, TCS, PostEx), and Cash-on-Delivery (COD) fraud verification shield.",
      "creator": {
        "@type": "Person",
        "name": "Zain ul Abidin",
        "jobTitle": "Founder & Chief Architect",
      },
      "publisher": {
        "@type": "Organization",
        "name": "Zedwix",
        "url": "https://zedwix.com",
        "sameAs": [
          "https://github.com/veuo-labs/zedwix-engine",
          "https://www.instagram.com/zedwix",
          "https://www.linkedin.com/in/zedwix",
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
      "@id": "https://zedwix.com/#organization",
      "name": "Zedwix",
      "url": "https://zedwix.com",
      "founder": {
        "@type": "Person",
        "name": "Zain ul Abidin",
      },
      "sameAs": [
        "https://github.com/veuo-labs/zedwix-engine",
        "https://www.instagram.com/zedwix",
        "https://www.linkedin.com/in/zedwix",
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
