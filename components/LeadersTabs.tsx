"use client";

import { useState } from "react";
import Link from "next/link";
import type { PlayerLeader } from "@/lib/types";

type AccentKey = "flame" | "neon" | "hoop";

const ACCENT: Record<AccentKey, { topText: string; topBar: string; bar: string }> = {
  flame: { topText: "text-flame-500", topBar: "bg-flame-500", bar: "bg-flame-500/40" },
  neon:  { topText: "text-neon-400",  topBar: "bg-neon-500",  bar: "bg-neon-500/40" },
  hoop:  { topText: "text-hoop-400",  topBar: "bg-hoop-500",  bar: "bg-hoop-500/40" },
};

export interface LeaderTab {
  key: string;
  label: string;
  subtitle: string;
  leaders: PlayerLeader[];
  accent: AccentKey;
}

/**
 * 탭형 리더 카드 — 득점 / 어시스트 / 리바운드 통합.
 * 홈 2열 pair 우측.
 */
export function LeadersTabs({ tabs }: { tabs: LeaderTab[] }) {
  const [idx, setIdx] = useState(0);
  const active = tabs[Math.min(idx, tabs.length - 1)];
  const c = ACCENT[active.accent];
  const max = Math.max(...active.leaders.map((l) => l.value), 1);

  return (
    <div className="card flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-court-700/60 px-3 py-2 md:px-4">
        <div className="flex min-w-0 flex-1 gap-1">
          {tabs.map((t, i) => {
            const sel = i === idx;
            return (
              <button
                key={t.key}
                onClick={() => setIdx(i)}
                className={[
                  "rounded border px-2 py-0.5 text-[12px] font-medium transition",
                  sel
                    ? "border-flame-500/40 bg-flame-500/10 text-flame-300"
                    : "border-court-700 bg-court-800/40 text-ink-400 hover:text-ink-200",
                ].join(" ")}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <Link
          href="/players"
          className="shrink-0 text-[12px] font-medium text-flame-400 hover:text-flame-300"
        >
          전체 →
        </Link>
      </div>

      <ul className="flex-1 space-y-1.5 px-3 py-2 md:px-4">
        {active.leaders.map((p) => {
          const pct = (p.value / max) * 100;
          const isTop = p.rank === 1;
          return (
            <li key={`${p.name}-${p.rank}`} className="flex items-center gap-2">
              <span
                className={[
                  "stat-num w-4 text-right text-[13px] font-semibold",
                  isTop ? c.topText : "text-ink-500",
                ].join(" ")}
              >
                {p.rank}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-medium text-ink-100">
                    {p.pcode ? (
                      <Link href={`/players/${p.pcode}`} className="hover:text-flame-400">
                        {p.name}
                      </Link>
                    ) : (
                      p.name
                    )}
                    <span className="text-[11px] font-normal text-ink-500"> · {p.team}</span>
                  </span>
                  <span className="stat-num text-[13px] font-semibold text-ink-50">
                    {p.value.toFixed(1)}
                    <span className="ml-0.5 text-[10px] font-normal text-ink-500">{p.unit}</span>
                  </span>
                </div>
                <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-court-700/60">
                  <div
                    className={`h-full ${isTop ? c.topBar : c.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
