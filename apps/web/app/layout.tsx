import type { Metadata, Viewport } from "next";
import { accountFont } from "@/components/account-ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Narik Waras - Know When to Stop.",
  description: "Cek tenaga dan pikiran, dan susun jadwal narik untuk pengemudi ojol.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.svg", apple: "/icons/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: "#123B2E" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={accountFont.variable}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
