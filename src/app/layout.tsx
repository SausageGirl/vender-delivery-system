import type { Metadata, Viewport } from "next";
import { APP_TITLE } from "@/lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_TITLE,
  description: `${APP_TITLE} — daily plan & delivery tracking for TD, TB, and Motor New Motech with Gap, CSV, print, and LINE summary`,
  applicationName: APP_TITLE,
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-icon", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#f4f6f9] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
