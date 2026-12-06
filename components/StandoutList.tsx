import Link from "next/link";
import { TEAM_COLORS } from "@/lib/data";
import type { PlayerStandoutWithGame } from "@/lib/standout";

/**
 * 컴팩트 WHAT STOOD OUT 리스트 — 홈 2열 pair 우측.
 *
 * 행 형식: [tone dot] 선수명 · 팀 · opp  |  stat (게임값) → Δ
 *  - 선수명 클릭 → /players/{playerNo}
 *  - 경기 opponent 는 작게
 *  - 데이터 없으면 안내
 */
export function StandoutList({
  items,
  limit = 5,
}: {
  items: PlayerStandoutWithGame[];
  limit?: number;
}) {
  return (
    <section className="card flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-court-700/60 bg-gradient-to-r from-flame-500/10 via-court-900/0 to-neon-500/10 px-3 py-2 md:px-4">
        <span className="chip border-flame-500/40 bg-flame-500/15 text-flame-400">
          <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
          WHAT STOOD OUT
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] text-ink-400">
          최근 경기 · 시즌 평균 대비 Δ
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 px-3 py-6 text-center text-[12px] text-ink-500">
          수집된 하이라이트 없음
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-court-700/40">
          {items.slice(0, limit).map((s, i) => (
            <Row key={`${s.playerNo}-${i}`} s={s} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Row({ s }: { s: PlayerStandoutWithGame }) {
  const teamColor = TEAM_COLORS[s.teamShort] ?? "#94a3b8";
  const isGood = s.goodOrBad === "good";
  const deltaTone = isGood ? "text-flame-400" : "text-ink-400";
  const sign = s.direction === "up" ? "+" : "−";
  return (
    <li className="flex items-center gap-2 px-3 py-2 md:px-4">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: teamColor }}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <Link
            href={`/players/${s.playerNo}`}
            className="truncate text-[13px] font-semibold text-ink-100 hover:text-flame-400"
          >
            {s.pname}
          </Link>
          <span className="text-[11px] text-ink-400">
            {s.teamShort} · vs {s.gameContext.opponent}
          </span>
        </div>
        <div className="truncate text-[11px] text-ink-400">{s.stat}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="stat-num text-[14px] font-bold text-ink-50">
          {s.fmtValue(s.gameValue)}
        </div>
        <div className={`stat-num text-[12px] font-semibold ${deltaTone}`}>
          {sign}
          {s.fmtValue(Math.abs(s.delta)).replace(/^[+−-]/, "")}
          <span className="ml-1 text-[11px] font-normal text-ink-400">vs 평균</span>
        </div>
      </div>
    </li>
  );
}
