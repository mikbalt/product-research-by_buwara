import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import localFont from "next/font/local";
import Image from "next/image";
import "./globals.css";

const forta = localFont({ src: "./fonts/Forta.ttf", weight: "400", variable: "--font-forta" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });

export const metadata: Metadata = {
  title: "Buwara product research",
  description: "Product ideas being tested by Buwara.",
  robots: { index: false, follow: false },
  icons: "/compass.png",
};

export const viewport = { themeColor: "#e8e4dc" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${forta.variable} ${montserrat.variable}`}>
      <body>
        <header className="site-header">
          <span className="brand">
            <Image src="/compass.png" alt="" width={48} height={48} priority /> buwara
          </span>
        </header>
        {children}
      </body>
    </html>
  );
}
