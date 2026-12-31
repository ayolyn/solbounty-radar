"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Radar,
  Wallet,
  ExternalLink,
  Search,
  RefreshCw,
  ShieldCheck,
  Coins,
  Clock,
  Sparkles,
  Copy,
  Check,
  Bookmark,
  MessageSquare,
} from "lucide-react";

interface Opportunity {
  id: string;
  title: string;
  kind: "bounty" | "grant" | "github";
  sponsor: string;
  rewardAmount: number;
  token: string;
  deadline: string | null;
  region: string;
  url: string;
  slug: string;
  comments?: number;
}

type TrackStatus = "saved" | "drafted" | "submitted";

interface WalletStats {
  address: string;
  solBalance: number;
  usdcBalance: number;
  usdgBalance: number;
  txCountSampled: number;
  recentTransactions: Array<{
    signature: string;
    blockTime: string | null;
    status: string;
    explorerUrl: string;
  }>;
  fetchedAt: string;
}

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  signMessage?: (
    message: Uint8Array,
    encoding: string
  ) => Promise<{ signature: Uint8Array }>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
  }
}

function formatDeadline(deadline: string | null): { label: string; urgent: boolean } {
  if (!deadline) return { label: "Rolling", urgent: false };
  const ms = new Date(deadline).getTime() - Date.now();
  const days = Math.ceil(ms / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: "Ended", urgent: false };
  if (days === 0) return { label: "Due Today", urgent: true };
  if (days <= 3) return { label: `${days}d left`, urgent: true };
  return { label: `${days}d left`, urgent: false };
}

export default function HomePage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loadingOpps, setLoadingOpps] = useState(true);
  const [kindFilter, setKindFilter] = useState<"all" | "bounty" | "grant" | "github" | "tracked">("all");
  const [query, setQuery] = useState("");
  const [minReward, setMinReward] = useState<number>(0);
  const [tracked, setTracked] = useState<Record<string, TrackStatus>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem("solbounty_tracked_v1");
      if (saved) setTracked(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  const cycleTrackStatus = (id: string) => {
    setTracked((prev) => {
      const current = prev[id];
      const nextMap = { ...prev };
      if (!current) nextMap[id] = "saved";
      else if (current === "saved") nextMap[id] = "drafted";
      else if (current === "drafted") nextMap[id] = "submitted";
      else delete nextMap[id];
      try {
        localStorage.setItem("solbounty_tracked_v1", JSON.stringify(nextMap));
      } catch {
        // ignore storage errors
      }
      return nextMap;
    });
  };

  // Solana Wallet & Proof-of-Work state
  const [walletInput, setWalletInput] = useState("");
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [walletStats, setWalletStats] = useState<WalletStats | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [githubHandle, setGithubHandle] = useState("ayolyn");
  const [powSignature, setPowSignature] = useState<string | null>(null);
  const [copiedPow, setCopiedPow] = useState(false);

  const fetchOpportunities = async () => {
    setLoadingOpps(true);
    try {
      const res = await fetch("/api/opportunities");
      const data = await res.json();
      setOpportunities(data.opportunities || []);
    } catch {
      setOpportunities([]);
    } finally {
      setLoadingOpps(false);
    }
  };

  useEffect(() => {
    fetchOpportunities();
  }, []);

  const fetchWalletStats = async (addr: string) => {
    const trimmed = addr.trim();
    if (!trimmed) return;
    setLoadingWallet(true);
    setWalletError(null);
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        setWalletError(data.error || "Unable to load Solana wallet");
        setWalletStats(null);
      } else {
        setWalletStats(data);
      }
    } catch {
      setWalletError("Network error querying Solana RPC");
    } finally {
      setLoadingWallet(false);
    }
  };

  const handleConnectWallet = async () => {
    setWalletError(null);
    const provider = window.solana;
    if (!provider) {
      setWalletError(
        "No Solana browser wallet detected (Phantom/Solflare). Paste any Solana address below to inspect live balances."
      );
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey = resp.publicKey.toString();
      setConnectedAddress(pubkey);
      setWalletInput(pubkey);
      await fetchWalletStats(pubkey);
    } catch {
      setWalletError("Wallet connection cancelled.");
    }
  };

  const handleSignProofOfWork = async () => {
    setWalletError(null);
    const provider = window.solana;
    if (!provider?.signMessage || !connectedAddress) {
      setWalletError("Connect Phantom or Solflare first to cryptographically sign your Proof-of-Work card.");
      return;
    }
    try {
      const message = `SolBounty Radar Verified Builder\nGitHub: @${githubHandle}\nWallet: ${connectedAddress}\nTimestamp: ${new Date().toISOString()}`;
      const encoded = new TextEncoder().encode(message);
      const signed = await provider.signMessage(encoded, "utf8");
      const hex = Array.from(signed.signature)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 32);
      setPowSignature(`sig_${hex}...`);
    } catch {
      setWalletError("Message signing cancelled.");
    }
  };

  const handleCopyPowCard = () => {
    if (!walletStats) return;
    const summary = `SolBounty Radar — Verified Solana Builder\nGitHub: https://github.com/${githubHandle}\nWallet: ${walletStats.address}\nBalances: ${walletStats.solBalance} SOL | ${walletStats.usdcBalance} USDC | ${walletStats.usdgBalance} USDG\nProof: ${powSignature || "Read-only inspection"}`;
    navigator.clipboard.writeText(summary);
    setCopiedPow(true);
    setTimeout(() => setCopiedPow(false), 2000);
  };

  const filteredOpps = useMemo(() => {
    return opportunities
      .filter((o) => {
        if (kindFilter === "all") return true;
        if (kindFilter === "tracked") return Boolean(tracked[o.id]);
        return o.kind === kindFilter;
      })
      .filter((o) => o.rewardAmount >= minReward)
      .filter((o) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          o.title.toLowerCase().includes(q) ||
          o.sponsor.toLowerCase().includes(q) ||
          o.token.toLowerCase().includes(q) ||
          o.region.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.rewardAmount - a.rewardAmount);
  }, [opportunities, kindFilter, minReward, query, tracked]);

  const totalLivePool = useMemo(
    () => filteredOpps.reduce((sum, o) => sum + (o.rewardAmount || 0), 0),
    [filteredOpps]
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#9945FF] to-[#14F195] text-slate-950 shadow-lg shadow-purple-500/20">
              <Radar className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              SolBounty Radar
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-400">
            Live Solana bounties, Superteam micro-grants, and onchain USDC/USDG/SOL payout tracking.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchOpportunities}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loadingOpps ? "animate-spin" : ""}`} />
            Refresh Feed
          </button>
          <button
            onClick={handleConnectWallet}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#9945FF] to-[#14F195] px-4 py-2 text-sm font-semibold text-slate-950 shadow-md transition hover:opacity-90"
          >
            <Wallet className="h-4 w-4" />
            {connectedAddress
              ? `${connectedAddress.slice(0, 4)}...${connectedAddress.slice(-4)}`
              : "Connect Solana Wallet"}
          </button>
        </div>
      </header>

      {/* Top KPI Row */}
      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#121722] p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Live Opportunities</span>
            <Sparkles className="h-4 w-4 text-[#14F195]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white">{filteredOpps.length}</p>
          <p className="mt-1 text-xs text-slate-400">
            Synced live from Superteam Earn API
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#121722] p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Visible Reward Pool</span>
            <Coins className="h-4 w-4 text-[#9945FF]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#14F195]">
            ${totalLivePool.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Combined USDC / USDG across filtered items
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#121722] p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Onchain Wallet Status</span>
            <ShieldCheck className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {walletStats
              ? `${walletStats.usdcBalance + walletStats.usdgBalance} USD`
              : "Not Connected"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {walletStats
              ? `${walletStats.solBalance} SOL · ${walletStats.usdcBalance} USDC · ${walletStats.usdgBalance} USDG`
              : "Connect wallet or paste pubkey below"}
          </p>
        </div>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left 2 Columns: Live Bounty & Grant Feed */}
        <section className="lg:col-span-2">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex flex-wrap rounded-xl border border-slate-800 bg-[#121722] p-1">
              {(["all", "bounty", "grant", "github", "tracked"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setKindFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    kindFilter === tab
                      ? "bg-[#9945FF] text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab === "all"
                    ? "All"
                    : tab === "bounty"
                      ? "Bounties"
                      : tab === "grant"
                        ? "Grants"
                        : tab === "github"
                          ? "GitHub"
                          : `Tracked (${Object.keys(tracked).length})`}
                </button>
              ))}
            </div>

            <div className="flex flex-1 gap-2 sm:max-w-md">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Solana, AI, Nigeria, USDC..."
                  className="w-full rounded-xl border border-slate-800 bg-[#121722] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-[#9945FF] focus:outline-none"
                />
              </div>
              <select
                value={minReward}
                onChange={(e) => setMinReward(Number(e.target.value))}
                className="rounded-xl border border-slate-800 bg-[#121722] px-3 py-2 text-sm text-slate-200 focus:border-[#9945FF] focus:outline-none"
              >
                <option value={0}>Any $</option>
                <option value={200}>$200+</option>
                <option value={500}>$500+</option>
                <option value={1000}>$1,000+</option>
              </select>
            </div>
          </div>

          {loadingOpps ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-2xl border border-slate-800 bg-[#121722]"
                />
              ))}
            </div>
          ) : filteredOpps.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#121722] p-8 text-center text-sm text-slate-400">
              No matching live opportunities found. Try lowering your minimum reward filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOpps.map((opp) => {
                const dl = formatDeadline(opp.deadline);
                return (
                  <article
                    key={opp.id}
                    className="group rounded-2xl border border-slate-800/90 bg-[#121722] p-4 transition hover:border-[#9945FF]/60"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                              opp.kind === "bounty"
                                ? "bg-purple-500/15 text-purple-300"
                                : opp.kind === "grant"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {opp.kind}
                          </span>
                          <span className="text-xs text-slate-400">{opp.sponsor}</span>
                          <span className="text-xs text-slate-600">•</span>
                          <span className="text-xs text-slate-400">{opp.region}</span>
                          {typeof opp.comments === "number" && (
                            <span className="inline-flex items-center gap-1 rounded bg-slate-800/80 px-1.5 py-0.5 text-[11px] text-slate-300">
                              <MessageSquare className="h-3 w-3" />
                              {opp.comments}
                            </span>
                          )}
                        </div>
                        <h2 className="text-base font-semibold text-white group-hover:text-[#14F195]">
                          {opp.title}
                        </h2>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                        <div className="text-right">
                          <span className="text-lg font-bold text-[#14F195]">
                            {opp.rewardAmount > 0
                              ? `${opp.rewardAmount.toLocaleString()} ${opp.token}`
                              : "Variable"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              dl.urgent
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {dl.label}
                          </span>
                          <button
                            onClick={() => cycleTrackStatus(opp.id)}
                            title="Cycle tracking status: Saved -> Drafted -> Submitted"
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                              tracked[opp.id] === "submitted"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : tracked[opp.id] === "drafted"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : tracked[opp.id] === "saved"
                                    ? "bg-purple-500/20 text-purple-300"
                                    : "bg-slate-800/80 text-slate-300 hover:bg-slate-700"
                            }`}
                          >
                            <Bookmark className="h-3 w-3" />
                            {tracked[opp.id] || "Track"}
                          </button>
                          <a
                            href={opp.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#9945FF]"
                          >
                            Open
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Solana Onchain Wallet Tracker & Builder Proof-of-Work Card */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#121722] p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Wallet className="h-4 w-4 text-[#14F195]" />
              Solana Earnings Tracker
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Inspect live mainnet SOL, USDC & USDG balances and recent confirmed payouts.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchWalletStats(walletInput);
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={walletInput}
                onChange={(e) => setWalletInput(e.target.value)}
                placeholder="Paste Solana address..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-[#14F195] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loadingWallet}
                className="shrink-0 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
              >
                {loadingWallet ? "..." : "Scan"}
              </button>
            </form>

            {walletError && (
              <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {walletError}
              </p>
            )}

            {walletStats && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-950 p-3 text-center">
                    <div className="text-[11px] text-slate-400">SOL</div>
                    <div className="mt-1 text-sm font-bold text-white">
                      {walletStats.solBalance}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 p-3 text-center">
                    <div className="text-[11px] text-slate-400">USDC</div>
                    <div className="mt-1 text-sm font-bold text-[#14F195]">
                      ${walletStats.usdcBalance}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 p-3 text-center">
                    <div className="text-[11px] text-slate-400">USDG</div>
                    <div className="mt-1 text-sm font-bold text-purple-300">
                      ${walletStats.usdgBalance}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recent Mainnet Activity
                  </h3>
                  {walletStats.recentTransactions.length === 0 ? (
                    <p className="text-xs text-slate-500">No recent transactions found.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {walletStats.recentTransactions.slice(0, 5).map((tx) => (
                        <li
                          key={tx.signature}
                          className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-xs"
                        >
                          <span className="font-mono text-slate-300">
                            {tx.signature.slice(0, 6)}...{tx.signature.slice(-6)}
                          </span>
                          <a
                            href={tx.explorerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#14F195] hover:underline"
                          >
                            Solscan
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Verifiable Builder Proof-of-Work Card */}
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-b from-[#151b2b] to-[#10141f] p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#9945FF]" />
              Builder Proof-of-Work Card
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sign a message with your Solana wallet to prove wallet ownership alongside your GitHub handle.
            </p>

            <div className="mt-3">
              <label className="text-[11px] font-medium text-slate-400">
                GitHub Handle
              </label>
              <input
                type="text"
                value={githubHandle}
                onChange={(e) => setGithubHandle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-[#9945FF] focus:outline-none"
              />
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={handleSignProofOfWork}
                className="flex-1 rounded-xl bg-[#9945FF] px-3 py-2 text-xs font-semibold text-white transition hover:bg-purple-500"
              >
                Sign with Wallet
              </button>
              <button
                onClick={handleCopyPowCard}
                disabled={!walletStats}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
              >
                {copiedPow ? <Check className="h-3.5 w-3.5 text-[#14F195]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPow ? "Copied" : "Copy"}
              </button>
            </div>

            {powSignature && (
              <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <div className="font-semibold">Wallet Ownership Verified</div>
                <div className="mt-1 font-mono text-[11px] text-emerald-200/80">
                  {powSignature}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
