import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "AI Auto Clipper",
  description: "Generate vertical clips from any YouTube video.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-950 text-gray-100 antialiased">
        <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
          {children}
        </main>
      </body>
    </html>
  );
}
