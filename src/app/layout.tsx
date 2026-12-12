import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Big_Shoulders, Caveat, IBM_Plex_Mono, Karla } from "next/font/google";
import "./globals.css";

const display = Big_Shoulders({
  variable: "--font-shoulders",
  adjustFontFallback: false,
  subsets: ["latin"],
});

const body = Karla({
  variable: "--font-karla",
  subsets: ["latin"],
});

const handwriting = Caveat({
  variable: "--font-hand",
  weight: "700",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BriefReady - From vague requests to verified expectations",
  description:
    "Project scope clarification and intelligence. Paste a client request, verify requirements with source evidence, and generate an editable brief.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${handwriting.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}
