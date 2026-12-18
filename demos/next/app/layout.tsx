import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scrollframe · Next.js",
  description: "Scrollframe scroll sequence in Next.js, rendered with @scrollframe/react.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
