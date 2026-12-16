import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/lib/app-context";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Hirable — Find work that fits",
  description: "A thoughtful AI-powered job portal connecting the right talent with the right teams.",
  keywords: ["jobs", "recruitment", "AI matching", "careers", "hiring"],
  openGraph: {
    title: "Hirable — Find work that fits",
    description: "AI-powered recruitment platform for modern teams.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
      </head>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
