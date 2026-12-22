import Image from "next/image";
import { HistoryIcon, SearchIcon, SettingsIcon } from "./Icons";

export function TopBar({
  search,
  onSearchChange,
  onOpenHistory,
  onOpenSettings,
  placeholder = "Search",
}: {
  search: string;
  onSearchChange: (val: string) => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  placeholder?: string;
}) {
  return (
    <header className="flex items-center gap-2.5 pt-1">
      <button
        type="button"
        onClick={onOpenHistory}
        aria-label="History"
        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#141418] text-zinc-300 transition active:scale-95 hover:border-white/20"
      >
        <Image src="/brand/icon.png" alt="QuantProFX" width={40} height={40} className="h-10 w-10 object-cover" />
      </button>

      <label className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3 focus-within:border-blue-500/60">
        <SearchIcon className="h-4 w-4 shrink-0 text-zinc-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            ✕
          </button>
        )}
      </label>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Settings"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141418] text-zinc-300 transition active:scale-95 hover:border-white/20"
      >
        <SettingsIcon className="h-[19px] w-[19px]" />
      </button>
    </header>
  );
}
