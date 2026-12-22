"use client";

import { useState } from "react";
import type { MiniBootstrap } from "../types";
import { ReferralHeroArt } from "./Icons";
import { TopBar } from "./TopBar";

export function ReferralsTab({
  referral,
  onOpenHistory,
  onOpenSettings,
  onShareInvite,
  onNotify,
}: {
  referral: MiniBootstrap["referral"];
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onShareInvite: (link: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const canClaim = referral.claimableUsd >= referral.minClaimUsd;

  return (
    <div className="space-y-5">
      <TopBar
        search={search}
        onSearchChange={setSearch}
        onOpenHistory={onOpenHistory}
        onOpenSettings={onOpenSettings}
      />

      {/* Centered Hero & Referral CTA (matches Screenshot 3) */}
      <div className="flex flex-col items-center pt-4 text-center">
        <ReferralHeroArt />

        <h2 className="mt-6 max-w-[260px] text-[24px] font-bold leading-tight tracking-tight text-white">
          Make money when your friends trade
        </h2>

        {/* 2-col stats with divider */}
        <div className="mt-6 grid w-full grid-cols-2 items-center divide-x divide-blue-900/40 py-2">
          <div className="px-3">
            <div className="text-xs font-medium text-zinc-400">Lifetime rewards</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-white">
              ${referral.lifetimeRewardsUsd.toFixed(3)}
            </div>
          </div>
          <div className="px-3">
            <div className="text-xs font-medium text-zinc-400">Friends referred</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-white">
              {referral.friendsReferred}
            </div>
          </div>
        </div>

        {/* Invite CTA */}
        <div className="mt-6 w-full space-y-3">
          <button
            type="button"
            onClick={() => onShareInvite(referral.link)}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2948d8] py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-950/50 transition active:scale-[0.98] hover:bg-[#3254eb]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M15 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4Zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6Zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4Z" />
            </svg>
            <span>Invite a friend</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!canClaim) {
                onNotify(`Minimum claim amount is $${referral.minClaimUsd.toFixed(4)}`);
                return;
              }
              onNotify("Claim request submitted to your wallet.");
            }}
            className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[15px] font-semibold transition active:scale-[0.98] ${
              canClaim
                ? "bg-[#2948d8] text-white"
                : "bg-[#1b2342] text-zinc-400"
            }`}
          >
            <span className="text-sm">✦</span>
            <span>Claim Reward</span>
          </button>
        </div>

        <p className="mt-4 text-[13px] font-semibold text-white">
          The minimum amount to claim is ${referral.minClaimUsd.toFixed(4)}
        </p>
        <p className="mt-2.5 text-xs text-zinc-400">
          Earn {referral.feeSharePct}% of all trading fees from each friend you refer.
        </p>
      </div>
    </div>
  );
}
