"use client";

import { useState } from "react";
import Image from "next/image";
import type { MarketToken } from "../types";

/* -------------------------- Top Bar & UI Icons -------------------------- */

export function HistoryIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function SettingsIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54a.49.49 0 0 0-.49-.42h-3.84a.49.49 0 0 0-.49.42l-.36 2.54c-.58.23-1.13.54-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .61.22l2.39-.96c.5.4 1.05.71 1.63.94l.36 2.54a.49.49 0 0 0 .49.42h3.84a.49.49 0 0 0 .49-.42l.36-2.54c.58-.23 1.13-.54 1.63-.94l2.39.96a.5.5 0 0 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z" />
    </svg>
  );
}

/* ------------------------- Quantprofx Brand & Nav ------------------------ */

/** QuantProFX concentric target swirl + orange spark mark. */
export function QuantProFXBrandIcon({ className = "h-6 w-6", active = true }: { className?: string; active?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 28 28" fill="none">
      <circle cx="13" cy="15" r="9.5" fill={active ? "#0b1736" : "transparent"} />
      <path
        d="M20.8 11.2A8.5 8.5 0 1 1 13 6.5"
        stroke={active ? "#3b82f6" : "#8e8e93"}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M17.5 14.2A4.8 4.8 0 1 1 13 10.2"
        stroke={active ? "#ffffff" : "#8e8e93"}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="13" cy="15" r="1.7" fill={active ? "#60a5fa" : "#8e8e93"} />
      {/* Top-right spark / plus */}
      <path
        d="M21.5 4.2v4.6M19.2 6.5h4.6"
        stroke={active ? "#f97316" : "#8e8e93"}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NavRadarIcon({ active }: { active: boolean }) {
  return <QuantProFXBrandIcon className="h-6 w-6" active={active} />;
}

export function NavTokensIcon({ active }: { active: boolean }) {
  const fill = active ? "#ffffff" : "#8e8e93";
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill={fill}>
      <circle cx="12" cy="6.8" r="2.65" />
      <circle cx="7.4" cy="15.2" r="2.65" />
      <circle cx="16.6" cy="15.2" r="2.65" />
    </svg>
  );
}

export function NavHeartIcon({ active }: { active: boolean }) {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill={active ? "#ffffff" : "none"}
      stroke={active ? "#ffffff" : "#8e8e93"}
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 20.5s-7-4.5-9-8.8C1.4 8.2 3.7 4.5 7.4 4.5c2.1 0 3.7 1.1 4.6 2.5.9-1.4 2.5-2.5 4.6-2.5 3.7 0 6 3.7 4.4 7.2-2 4.3-9 8.8-9 8.8Z" />
    </svg>
  );
}

export function NavSatelliteIcon({ active }: { active: boolean }) {
  const c = active ? "#ffffff" : "#8e8e93";
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke={c}
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7.5 11.5a5 5 0 0 1 7.1-7.1l4.9 4.9A5 5 0 0 1 12.4 16.4L7.5 11.5Z" />
      <path d="m10.5 14.5-4.8 4.8" />
      <path d="m14.8 16.5-3 4.2" />
    </svg>
  );
}

export function NavWalletIcon({ active }: { active: boolean }) {
  const c = active ? "#ffffff" : "#8e8e93";
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke={c}
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5.5" width="18" height="13.5" rx="3.2" />
      <path d="M15.5 11.2h5.5v3.2h-5.5a1.6 1.6 0 0 1 0-3.2Z" />
      <circle cx="16" cy="12.8" r="0.65" fill={c} />
    </svg>
  );
}

/* ---------------------------- Authentic Chain Logos --------------------------- */

export function SolanaGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#09090b] ring-1 ring-black"
    >
      <svg viewBox="0 0 20 20" className="h-[68%] w-[68%]">
        <defs>
          <linearGradient id="solGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9945FF" />
            <stop offset="50%" stopColor="#14F195" />
            <stop offset="100%" stopColor="#00FFA3" />
          </linearGradient>
        </defs>
        <path d="M4.2 5.2h11.6l-1.9 2.2H2.3l1.9-2.2Z" fill="url(#solGrad)" />
        <path d="M2.3 9.1h11.6l1.9 2.2H4.2L2.3 9.1Z" fill="url(#solGrad)" />
        <path d="M4.2 13h11.6l-1.9 2.2H2.3L4.2 13Z" fill="url(#solGrad)" />
      </svg>
    </span>
  );
}

export function BaseGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0052FF] ring-1 ring-black"
    >
      <span className="h-[46%] w-[46%] rounded-full border-2 border-white border-r-transparent" />
    </span>
  );
}

export function BnbGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#181a20] ring-1 ring-black"
    >
      <svg viewBox="0 0 20 20" className="h-[72%] w-[72%]" fill="#F3BA2F">
        <path d="M10 3.2 6.8 6.4l1.2 1.2L10 5.6l2 2 1.2-1.2L10 3.2Zm-4.8 4.8L4 9.2l1.2 1.2 1.2-1.2-1.2-1.2Zm9.6 0-1.2 1.2 1.2 1.2 1.2-1.2-1.2-1.2ZM10 8l-2 2 2 2 2-2-2-2Zm0 4.4-2-2-1.2 1.2L10 14.8l3.2-3.2-1.2-1.2-2 2Z" />
      </svg>
    </span>
  );
}

export function EthGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#e4e4e7] ring-1 ring-black"
    >
      <svg viewBox="0 0 20 20" className="h-[72%] w-[72%]">
        <path d="M10 2.5 5.5 10.1 10 12.7l4.5-2.6L10 2.5Z" fill="#3f3f46" />
        <path d="M10 13.7 5.5 11.1 10 17.5l4.5-6.4-4.5 2.6Z" fill="#18181b" />
      </svg>
    </span>
  );
}

export function TonGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0098EA] ring-1 ring-black"
    >
      <svg viewBox="0 0 24 24" className="h-[64%] w-[64%]" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinejoin="round">
        <path d="M6.2 7.5h11.6c1 0 1.6 1.1 1.1 2L12 20 5.1 9.5c-.5-.9.1-2 1.1-2Z" />
        <path d="M12 7.5V20" />
      </svg>
    </span>
  );
}

export function TronGlyph({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#EF0027] ring-1 ring-black"
    >
      <svg viewBox="0 0 24 24" className="h-[64%] w-[64%]" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinejoin="round">
        <path d="M4.5 5.5 18.8 8.3 11 19.2 4.5 5.5Z" />
        <path d="m4.5 5.5 7.4 5.7 6.9-2.9M11.9 11.2 11 19.2" />
      </svg>
    </span>
  );
}

export function ChainBadge({ chain, size = 16 }: { chain: MarketToken["chain"]; size?: number }) {
  if (chain === "solana") return <SolanaGlyph size={size} />;
  if (chain === "base") return <BaseGlyph size={size} />;
  if (chain === "bsc") return <BnbGlyph size={size} />;
  if (chain === "ton") return <TonGlyph size={size} />;
  return <EthGlyph size={size} />;
}

export function NetworkBadgesRow() {
  return (
    <div className="flex items-center -space-x-1.5">
      <SolanaGlyph size={18} />
      <BaseGlyph size={18} />
      <BnbGlyph size={18} />
      <EthGlyph size={18} />
      <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#84cc16] text-[9px] font-black text-black ring-1 ring-black">
        P
      </span>
      <TonGlyph size={18} />
      <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1e3a8a] text-[9px] font-bold text-sky-300 ring-1 ring-black">
        A
      </span>
    </div>
  );
}

export function BaseBnbStackedIcon() {
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1c1c22]">
      <span className="h-4 w-4 rounded bg-[#0052FF]" />
      <span className="-ml-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#181a20] ring-1 ring-black">
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="#F3BA2F">
          <path d="M10 3.2 6.8 6.4l1.2 1.2L10 5.6l2 2 1.2-1.2L10 3.2ZM10 8l-2 2 2 2 2-2-2-2Zm0 4.4-2-2-1.2 1.2L10 14.8l3.2-3.2-1.2-1.2-2 2Z" />
        </svg>
      </span>
    </span>
  );
}

/* ------------------------- Category Pill SVG Icons ------------------------ */

export function CategoryIcon({
  id,
}: {
  id: "verified" | "trending" | "stocks" | "bonding" | "gainers" | "losers";
}) {
  if (id === "verified") {
    return (
      <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500 text-[10px] font-black text-white">
        ✓
      </span>
    );
  }
  if (id === "trending") {
    return (
      <svg className="h-4 w-4 text-orange-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.5 2.5c.3 2.7-1.1 4.6-2.8 6.2-1.2 1.2-2.2 2.4-2.2 4.1 0 1.4.8 2.6 2 3.2-.6-1.1-.4-2.4.5-3.4.9-.9 1.6-1.9 1.7-3.2 1.8 1.4 3.3 3.7 3.3 6.1 0 3.2-2.5 5.5-5.8 5.5-3.4 0-6.2-2.6-6.2-6.1 0-3.1 2-5.6 4.4-7.8 2-1.8 3.9-3.1 5.1-4.6Z" />
      </svg>
    );
  }
  if (id === "stocks") {
    return (
      <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-zinc-200 text-rose-500">
        <svg className="h-3 w-3" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M3 14 8 9l3 3 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (id === "bonding") {
    return (
      <svg className="h-4 w-4 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3a2 2 0 0 1 2 2h3a2 2 0 0 1 2 2v3a2 2 0 1 0 0 4v3a2 2 0 0 1-2 2h-3a2 2 0 1 0-4 0H7a2 2 0 0 1-2-2v-3a2 2 0 0 1 0-4V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2-2Z" />
      </svg>
    );
  }
  if (id === "gainers") {
    return (
      <svg className="h-4 w-4 text-sky-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M14.5 3.5c3.2 0 6 2.8 6 6 0 4.5-4.3 8.2-8.7 9.8l-2.6-2.6c1.6-4.4 5.3-8.7 5.3-13.2ZM7.8 14.3l1.9 1.9-2.8 2.8-2.4-.5-.5-2.4 3.8-1.8Z" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4 text-amber-400" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="11" r="8" />
      <circle cx="9.5" cy="9.5" r="1.2" fill="#18181b" />
      <circle cx="14.5" cy="9.5" r="1.2" fill="#18181b" />
      <path d="M9 14c1 .8 5 .8 6 0" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M6 17c1.5 2 10.5 2 12 0" fill="#f59e0b" />
    </svg>
  );
}

/* ------------------------- Authentic Token Logos ------------------------- */

export function TokenLogoArtwork({
  id,
  initials,
  accentColor,
  logoUrl,
}: {
  id: string;
  initials: string;
  accentColor: string;
  logoUrl?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (logoUrl && !imgFailed) {
    return (
      <div className="relative h-full w-full overflow-hidden rounded-full bg-[#1a1a20]">
        <Image
          src={logoUrl}
          alt={initials}
          fill
          sizes="44px"
          unoptimized
          onError={() => setImgFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }
  if (id === "quantus") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#131317]">
        <circle cx="21" cy="21" r="11.5" fill="none" stroke="#f97316" strokeWidth="4.6" />
        <path d="M25 25l8.5 8" stroke="#f97316" strokeWidth="4.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "berkshire") {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-full bg-[#242178] font-serif text-base font-extrabold tracking-tight text-white">
        BH
      </div>
    );
  }
  if (id === "pompompurin") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full">
        <defs>
          <linearGradient id="pomBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#86efac" />
            <stop offset="100%" stopColor="#93c5fd" />
          </linearGradient>
        </defs>
        <circle cx="22" cy="22" r="22" fill="#fef9c3" />
        <path d="M12 24c0-7 4-11 10-11s10 4 10 11v7c0 3-4 4-10 4s-10-1-10-4v-7Z" fill="url(#pomBg)" stroke="#18181b" strokeWidth="1.5" />
        <ellipse cx="22" cy="13.5" rx="5.5" ry="2.5" fill="#78350f" />
        <circle cx="18.5" cy="22" r="1.3" fill="#18181b" />
        <circle cx="25.5" cy="22" r="1.3" fill="#18181b" />
      </svg>
    );
  }
  if (id === "jimmy-rustles") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#27272a]">
        <circle cx="22" cy="22" r="18" fill="#3f3f46" />
        <ellipse cx="22" cy="24" rx="11" ry="12" fill="#18181b" />
        <ellipse cx="22" cy="26" rx="8" ry="6" fill="#71717a" />
        <circle cx="18.5" cy="19" r="1.6" fill="#ffffff" />
        <circle cx="25.5" cy="19" r="1.6" fill="#ffffff" />
      </svg>
    );
  }
  if (id === "cockroach") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#f5f5f4]">
        <ellipse cx="22" cy="24" rx="11" ry="14" fill="#92400e" />
        <ellipse cx="22" cy="18" rx="9" ry="7" fill="#b45309" />
        <circle cx="18.5" cy="16.5" r="2.2" fill="#ffffff" />
        <circle cx="25.5" cy="16.5" r="2.2" fill="#ffffff" />
        <circle cx="18.5" cy="16.5" r="1" fill="#18181b" />
        <circle cx="25.5" cy="16.5" r="1" fill="#18181b" />
        <path d="M16 11 11 5M28 11l5-6" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "irl") {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-full bg-[#f97316]">
        <div className="rounded-lg border-2 border-white px-1.5 py-0.5 text-[11px] font-black tracking-tight text-white">
          IRL
        </div>
      </div>
    );
  }
  if (id === "singularity") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#022c22]">
        <circle cx="22" cy="22" r="17" fill="#064e3b" />
        <circle cx="22" cy="22" r="12" fill="none" stroke="#34d399" strokeWidth="3" strokeDasharray="18 6" />
        <circle cx="22" cy="22" r="6" fill="#a7f3d0" />
      </svg>
    );
  }
  if (id === "polkadot-loss") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#09090b]">
        {[0, 60, 120, 180, 240, 300].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={deg}
              cx={22 + Math.cos(rad) * 11}
              cy={22 + Math.sin(rad) * 11}
              r="3.6"
              fill="#ffffff"
            />
          );
        })}
      </svg>
    );
  }
  if (id === "nolimitgains") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#18181b]">
        <circle cx="22" cy="22" r="17" fill="none" stroke="#ffffff" strokeWidth="2.4" />
        <text x="14" y="21" fill="#ffffff" fontSize="10" fontWeight="bold">$</text>
        <text x="24" y="21" fill="#ffffff" fontSize="10" fontWeight="bold">$</text>
        <path d="M14 27c2.5 4 13.5 4 16 0" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "call-lattice") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#09090b]">
        <circle cx="22" cy="22" r="15" fill="none" stroke="#ea580c" strokeWidth="1.6" />
        <ellipse cx="22" cy="22" rx="7" ry="15" fill="none" stroke="#ea580c" strokeWidth="1.3" />
        <line x1="7" y1="22" x2="37" y2="22" stroke="#ea580c" strokeWidth="1.3" />
        <line x1="9" y1="15" x2="35" y2="15" stroke="#ea580c" strokeWidth="1.1" />
        <line x1="9" y1="29" x2="35" y2="29" stroke="#ea580c" strokeWidth="1.1" />
      </svg>
    );
  }
  if (id === "call-blip") {
    return (
      <svg viewBox="0 0 44 44" className="h-full w-full rounded-full bg-[#09090b]">
        <defs>
          <linearGradient id="blipCard" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#4ade80" />
          </linearGradient>
        </defs>
        <rect x="11" y="14" width="22" height="15" rx="3" transform="rotate(-12 22 22)" fill="url(#blipCard)" />
        <rect x="12" y="17" width="20" height="3" transform="rotate(-12 22 22)" fill="#09090b" opacity="0.65" />
      </svg>
    );
  }

  return (
    <div
      style={{ backgroundColor: accentColor }}
      className="flex h-full w-full items-center justify-center rounded-full text-sm font-bold text-white shadow-inner"
    >
      {initials}
    </div>
  );
}

/* --------------------- Wallet & AutoTrade Brand Icons --------------------- */

export function AssetsEmptyIcon() {
  return (
    <Image
      src="/brand/Quantprofx%20Neon%20Trading%20Robot.png"
      alt="QuantProFX"
      width={44}
      height={44}
      className="h-11 w-11 rounded-xl object-cover shadow-lg"
    />
  );
}

/** QuantProFX referral hero image. */
export function ReferralHeroArt() {
  return (
    <Image
      src="/brand/Quantprofx%20Invite%20and%20Earn%20Rewards.png"
      alt="QuantProFX invite and earn rewards"
      width={320}
      height={180}
      className="h-40 w-auto rounded-2xl border border-white/10 object-cover shadow-lg shadow-blue-950/30"
      priority
    />
  );
}
