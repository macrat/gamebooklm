import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GamebookLM",
  description: "Your own story written by AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>
        <div className="gamebooklm">
          {children}
        </div>
      </body>
    </html>
  );
}
