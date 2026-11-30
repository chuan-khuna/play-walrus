import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistSerifRegular } from "geist/font/serif/regular";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

const favicon =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22%3E%3Ctext y=%22.9em%22 font-size=%2290%22%3E%F0%9F%A6%AD%3C/text%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: "Walrus",
  description: "Walrus is the free daily trivia game for developers. Seven prompts, rarer answers score more, and your rank grows from intern to principal engineer.",
  icons: { icon: favicon },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistSerifRegular.variable}`}>
      <body>
        <main className="page">
          <header className="masthead">
            <h1>
              <Link href="/">
                Walrus<span className="op">:=</span>
              </Link>
            </h1>
            <p className="tagline">The daily trivia game for developers. Seven prompts. Rarer answers score more.</p>
            <nav className="nav" aria-label="Main">
              <Link href="/">Play</Link>
              <Link href="/history">History</Link>
            </nav>
          </header>
          {children}
          <footer className="foot">
            <p>Free. No account. Same seed, same game.</p>
            <nav aria-label="Footer">
              <Link href="/">Play</Link>
              <Link href="/history">History</Link>
              <a href="https://www.playzebra.io/" rel="noopener noreferrer">
                Inspired by Zebra
              </a>
            </nav>
            <p>
              <span className="ps">&gt;&gt;&gt;</span>Walrus := rare answers win
            </p>
          </footer>
        </main>
      </body>
    </html>
  );
}
