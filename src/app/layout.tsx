import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ToastProvider } from "@/components/toast";
import { SiteBackdrop } from "@/components/brand";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — direct links for Nuvio`,
    template: `%s · ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  referrer: "no-referrer",
  openGraph: {
    title: `${APP_NAME} — direct links for Nuvio`,
    description: APP_DESCRIPTION,
    type: "website",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/brand/logo.png",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#05070f",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans antialiased">
        <SiteBackdrop />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
