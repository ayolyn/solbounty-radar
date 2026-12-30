import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SolBounty Radar — Live Solana Bounties, Grants & Onchain Earnings",
  description:
    "Discover active Solana bounties and micro-grants, track live USDC/USDG/SOL onchain wallet balances, and generate verifiable Solana Builder Proof-of-Work cards.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0B0E14] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
