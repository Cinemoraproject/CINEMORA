import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CINEMORA — A World of Stories",
  description: "Discover movies, series and stories from across the universe.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
