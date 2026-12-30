import { NextRequest, NextResponse } from "next/server";
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

const RPC_ENDPOINT =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

// Official Solana Mainnet SPL mints for bounty payouts
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const USDG_MINT = "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH";

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address")?.trim();
  if (!address) {
    return NextResponse.json(
      { error: "Missing required ?address=<solana-pubkey> parameter" },
      { status: 400 }
    );
  }

  let pubkey: PublicKey;
  try {
    pubkey = new PublicKey(address);
  } catch {
    return NextResponse.json(
      { error: "Invalid Solana public key address" },
      { status: 400 }
    );
  }

  try {
    const connection = new Connection(RPC_ENDPOINT, "confirmed");

    const [lamports, tokenAccounts, signatures] = await Promise.all([
      connection.getBalance(pubkey),
      connection.getParsedTokenAccountsByOwner(pubkey, {
        programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"),
      }),
      connection.getSignaturesForAddress(pubkey, { limit: 8 }),
    ]);

    let usdcBalance = 0;
    let usdgBalance = 0;

    for (const acc of tokenAccounts.value) {
      const parsed = acc.account.data.parsed?.info;
      const mint: string | undefined = parsed?.mint;
      const uiAmount: number = parsed?.tokenAmount?.uiAmount ?? 0;
      if (mint === USDC_MINT) usdcBalance += uiAmount;
      if (mint === USDG_MINT) usdgBalance += uiAmount;
    }

    const recentTransactions = signatures.map((sig) => ({
      signature: sig.signature,
      blockTime: sig.blockTime ? new Date(sig.blockTime * 1000).toISOString() : null,
      status: sig.err ? "failed" : "confirmed",
      explorerUrl: `https://solscan.io/tx/${sig.signature}`,
    }));

    return NextResponse.json({
      address: pubkey.toBase58(),
      solBalance: Number((lamports / LAMPORTS_PER_SOL).toFixed(4)),
      usdcBalance: Number(usdcBalance.toFixed(2)),
      usdgBalance: Number(usdgBalance.toFixed(2)),
      txCountSampled: recentTransactions.length,
      recentTransactions,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to query Solana RPC";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
