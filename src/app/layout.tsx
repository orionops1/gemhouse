import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
export const metadata:Metadata={
  title:"Gemhouse — Inventory Management",
  description:"A clear, traceable view of your gemstone and jewellery inventory.",
  applicationName:"Gemhouse"
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><AppShell>{children}</AppShell></body></html>;
}
