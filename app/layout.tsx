import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GoPage - 智能爬蟲平台",
  description: "基於 Next.js 的智能網頁爬蟲平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}

