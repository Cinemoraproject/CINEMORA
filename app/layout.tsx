
import "./app/globals.css";

export const metadata = {
  title: "CINEMORA – A World of Stories",
  description: "Discover movies and TV series from around the world.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
