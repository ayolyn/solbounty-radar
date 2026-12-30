# SolBounty Radar

A live, open-source Solana bounty & grant discovery dashboard with onchain **SOL / USDC / USDG** wallet earnings tracking and wallet-signed **Builder Proof-of-Work** cards.

## Features
- **Live Opportunity Radar (`/api/opportunities`)**: Aggregates active Solana bounties and micro-grants from Superteam Earn with instant filtering by type (*Bounties*, *Grants*), keyword, minimum reward, and deadline urgency.
- **Solana Mainnet Earnings Tracker (`/api/wallet`)**: Powered by `@solana/web3.js` to read live mainnet SOL, USDC, and USDG SPL token balances plus recent confirmed transactions linked to Solscan.
- **Builder Proof-of-Work Card**: Connects to Phantom / Solflare (`window.solana`) and signs an off-chain ownership message (`signMessage`) linking a builder's Solana wallet to their GitHub profile.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables (Optional)
- `SOLANA_RPC_URL`: Custom Solana mainnet RPC endpoint (defaults to `https://api.mainnet-beta.solana.com`).
