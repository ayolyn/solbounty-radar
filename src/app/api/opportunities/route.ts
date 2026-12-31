import { NextResponse } from "next/server";

export interface Opportunity {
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

export const revalidate = 300;

export async function GET() {
  try {
    const headers = {
      "User-Agent": "SolBountyRadar/1.1",
      Accept: "application/json",
    };

    const [listingsRes, grantsRes, githubRes] = await Promise.allSettled([
      fetch("https://earn.superteam.fun/api/listings/?take=40&status=open", {
        headers,
        next: { revalidate: 300 },
      }),
      fetch("https://earn.superteam.fun/api/grants/?take=40", {
        headers,
        next: { revalidate: 300 },
      }),
      fetch(
        `https://api.github.com/search/issues?q=${encodeURIComponent(
          'repo:Expensify/App is:open is:issue label:"Help Wanted" -label:Reviewing -label:"Awaiting Payment"'
        )}&sort=created&order=desc&per_page=10`,
        {
          headers: {
            ...headers,
            Accept: "application/vnd.github.v3+json",
          },
          next: { revalidate: 300 },
        }
      ),
    ]);

    const opportunities: Opportunity[] = [];

    if (listingsRes.status === "fulfilled" && listingsRes.value.ok) {
      const rawListings = await listingsRes.value.json();
      const list = Array.isArray(rawListings)
        ? rawListings
        : rawListings.data || rawListings.listings || [];

      for (const item of list) {
        opportunities.push({
          id: `bounty-${item.id || item.slug}`,
          title: item.title || "Untitled Bounty",
          kind: "bounty",
          sponsor: item.sponsor?.name || "Superteam Partner",
          rewardAmount: Number(item.rewardAmount || item.usdValue || 0),
          token: item.token || "USDC",
          deadline: item.deadline || null,
          region: item.region || "GLOBAL",
          url: `https://earn.superteam.fun/listing/${item.slug}`,
          slug: item.slug,
        });
      }
    }

    if (grantsRes.status === "fulfilled" && grantsRes.value.ok) {
      const rawGrants = await grantsRes.value.json();
      const list = Array.isArray(rawGrants)
        ? rawGrants
        : rawGrants.data || rawGrants.grants || [];

      for (const item of list) {
        opportunities.push({
          id: `grant-${item.id || item.slug}`,
          title: item.title || "Untitled Grant",
          kind: "grant",
          sponsor: item.sponsor?.name || "Superteam",
          rewardAmount: Number(item.maxReward || item.rewardAmount || 0),
          token: item.token || "USDG",
          deadline: null,
          region: item.region || "GLOBAL",
          url: `https://earn.superteam.fun/grants/${item.slug}`,
          slug: item.slug,
        });
      }
    }

    if (githubRes.status === "fulfilled" && githubRes.value.ok) {
      const rawGh = await githubRes.value.json();
      for (const issue of rawGh.items || []) {
        const priceMatch = String(issue.title || "").match(/\[\$(\d+)\]/);
        const amount = priceMatch ? Number(priceMatch[1]) : 250;
        opportunities.push({
          id: `github-expensify-${issue.number}`,
          title: issue.title || `Issue #${issue.number}`,
          kind: "github",
          sponsor: "Expensify/App",
          rewardAmount: amount,
          token: "USD",
          deadline: null,
          region: "GLOBAL",
          url: issue.html_url,
          slug: `expensify-${issue.number}`,
          comments: Number(issue.comments ?? 0),
        });
      }
    }

    return NextResponse.json({
      updatedAt: new Date().toISOString(),
      count: opportunities.length,
      opportunities,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch opportunities";
    return NextResponse.json({ error: message, opportunities: [] }, { status: 500 });
  }
}
