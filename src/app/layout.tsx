import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "../styles.css";

export const metadata: Metadata = {
  title: "skibidi toilet",
  description: "skibidi toilet",
};

export const viewport: Viewport = { themeColor: "#fffff8" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
