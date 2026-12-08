import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
export const metadata:Metadata={
  title:"Disanayake Gem Studio — Gem & Jewellery Business",
  description:"Gem and jewellery inventory, trading, workshop operations and financial management.",
  applicationName:"Disanayake Gem Studio"
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><AppShell>{children}</AppShell></body></html>;
}
