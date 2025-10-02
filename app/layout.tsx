import type { Metadata } from "next";
import { Mona_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin"],
});


export const metadata: Metadata = {
  title: "Prepwise by Raghu Nandan",
  description: "An AI-powered platform for preparing for mock interview, developed by Raghu Nandan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${monaSans.className} antialiased pattern`}>
          {children}
          <Toaster />
          <footer className="text-center py-4 text-xs text-muted-foreground">
            <p>© 2024 PrepAi - Developed by Raghu Nandan</p>
          </footer>
      </body>
    </html>
  );
}
