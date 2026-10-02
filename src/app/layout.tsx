import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import SiteNavbar from "@/components/SiteNavbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ZedHub — Modern Commerce OS & Store Platform",
  description: "Launch your high-converting online brand in 30 seconds with ZedHub. Powered by Medusa 2 architecture, Zed AI Voice Store Manager, and zero monthly fees forever.",
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full`}>
      <body className="min-h-full flex flex-col antialiased">
        <SiteNavbar />
        {children}
      </body>
    </html>
  );
}
