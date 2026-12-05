"use client";

import { useState } from "react";
import Link from "next/link";
import { TEAM_COLORS } from "@/lib/data";
import { fmtDate, type RawGame } from "@/lib/gamesUtil";
import type { TeamStyle } from "@/lib/teamStyle";

export interface MatchupData {
  game: RawGame;
  homeStanding: { rank: number | null; wins: number; losses: number } | null;
  awayStanding: { rank: number | null; wins: number; losses: number } | null;
  homeForm: ("W" | "L")[];
  awayForm: ("W" | "L")[];
  h2h: { aWins: number; bWins: number; count: number };
  homeStyle: TeamStyle | null;
  awayStyle: TeamStyle | null;
  leagueRange: Record<keyof TeamStyle, { min: number; max: number }>;
  /** 자동 생성된 관전 포인트 (narratives 축약) — 데이터 없으면 빈 배열 */
  highlights: string[];
}

/**
 * MATCHUP LAB — 가장 가까운 경기일의 매치업 프리뷰.
 *
 *  - 복수 경기면 상단 탭으로 선택
 *  - 지표 4종 (ORtg/DRtg/Pace/3PA) 리그 range 기준 상대 위치 표시
 *  - 양 팀 중 한쪽이라도 team-style 없으면 지표 블록 숨김
 *  - 관전 포인트 (narratives) 빈 배열이면 숨김
 *  - 액션: 경기 상세 + 팀 비교 링크
 */
export function MatchupLab({
  matchups,
  logos,
}: {
  matchups: MatchupData[];
  logos: Record<string, string | null>;
}) {
  const [idx, setIdx] = useState(0);
  if (matchups.length === 0) return null;
  const active = matchups[Math.min(idx, matchups.length - 1)];

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-court-700/60 bg-gradient-to-r from-hoop-500/10 via-court-900/0 to-neon-500/10 px-4 py-3 md:px-5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="chip border-hoop-500/40 bg-hoop-500/15 text-hoop-400">
              <span className="h-1.5 w-1.5 rounded-full bg-hoop-500" />
              MATCHUP LAB
            </span>
            <h2 className="mt-1.5 text-base font-bold tracking-tight text-ink-50">
              {fmtDate(active.game.date)} · {active.game.time} 매치업 프리뷰
            </h2>
          </div>
          <Link
            href="/compare"
            className="text-[13px] font-medium text-flame-400 hover:text-flame-300"
          >
            팀 비교 →
          </Link>
        </div>

        {/* 다중 매치업 — 탭 */}
        {matchups.length > 1 && (
          <nav className="mt-3 -mx-1 flex flex-wrap gap-1">
            {matchups.map((m, i) => {
              const sel = i === idx;
              return (
                <button
                  key={i}
                  onClick={() => setIdx(i)}
                  className={[
                    "rounded-md border px-2.5 py-1 text-[12px] font-medium transition",
                    sel
                      ? "border-hoop-500/50 bg-hoop-500/15 text-hoop-300"
                      : "border-court-700 bg-court-800/40 text-ink-400 hover:border-court-600 hover:text-ink-200",
                  ].join(" ")}
                >
                  {m.game.homeShort} <span className="text-ink-600">vs</span> {m.game.awayShort}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="p-4 md:p-5">
        {/* 양 팀 헤더 */}
        <TeamsHeader data={active} logos={logos} />

        {/* 지표 비교 */}
        {active.homeStyle && active.awayStyle && (
          <StyleBlock
            homeShort={active.game.homeShort}
            awayShort={active.game.awayShort}
            homeColor={TEAM_COLORS[active.game.homeShort] ?? "#94a3b8"}
            awayColor={TEAM_COLORS[active.game.awayShort] ?? "#94a3b8"}
            homeStyle={active.homeStyle}
            awayStyle={active.awayStyle}
            range={active.leagueRange}
          />
        )}

        {/* 관전 포인트 */}
        {active.highlights.length > 0 && (
          <div className="mt-5 rounded-md border border-court-700/60 bg-court-800/40 p-3">
            <div className="mb-1.5 text-[11px] uppercase tracking-wider text-ink-500">
              관전 포인트
            </div>
            <ul className="space-y-1.5">
              {active.highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2 text-[13px] text-ink-100">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-flame-500" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 하단 액션 */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <Link
            href={`/games/${encodeURIComponent(active.game.date.replace(/-/g, ""))}-${(active.game.time || "0000").replace(":", "")}-${encodeURIComponent(active.game.homeShort)}-${encodeURIComponent(active.game.awayShort)}`}
            className="rounded-md border border-flame-500/40 bg-flame-500/10 px-3 py-1.5 text-[13px] font-medium text-flame-400 hover:bg-flame-500/20"
          >
            경기 상세 분석 →
          </Link>
        </div>
      </div>
    </section>
  );
}

function TeamsHeader({
  data,
  logos,
}: {
  data: MatchupData;
  logos: Record<string, string | null>;
}) {
  const g = data.game;
  const homeColor = TEAM_COLORS[g.homeShort] ?? "#94a3b8";
  const awayColor = TEAM_COLORS[g.awayShort] ?? "#94a3b8";

  return (
    <div className="flex items-center justify-between gap-3">
      <TeamColumn
        short={g.homeShort}
        color={homeColor}
        logo={logos[g.homeShort] ?? null}
        role="홈"
        standing={data.homeStanding}
        form={data.homeForm}
        align="left"
      />
      <div className="shrink-0 text-center">
        <div className="stat-num text-xl font-bold text-ink-300">VS</div>
        {data.h2h.count > 0 ? (
          <div className="mt-1 text-[11px] text-ink-500">
            H2H{" "}
            <span className="stat-num text-ink-300" style={{ color: homeColor }}>
              {data.h2h.aWins}
            </span>
            {" - "}
            <span className="stat-num text-ink-300" style={{ color: awayColor }}>
              {data.h2h.bWins}
            </span>
          </div>
        ) : (
          <div className="mt-1 text-[11px] text-ink-500">첫 맞대결</div>
        )}
      </div>
      <TeamColumn
        short={g.awayShort}
        color={awayColor}
        logo={logos[g.awayShort] ?? null}
        role="원정"
        standing={data.awayStanding}
        form={data.awayForm}
        align="right"
      />
    </div>
  );
}

function TeamColumn({
  short,
  color,
  logo,
  role,
  standing,
  form,
  align,
}: {
  short: string;
  color: string;
  logo: string | null;
  role: string;
  standing: { rank: number | null; wins: number; losses: number } | null;
  form: ("W" | "L")[];
  align: "left" | "right";
}) {
  const alignClass = align === "right" ? "items-end text-right" : "items-start";
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-1 ${alignClass}`}>
      <span className="text-[10px] uppercase tracking-[0.1em] text-ink-500">{role}</span>
      <div className={`flex items-center gap-2 ${align === "right" ? "flex-row-reverse" : ""}`}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center md:h-10 md:w-10">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={short} className="h-full w-full object-contain" />
          ) : (
            <span
              className="h-6 w-6 rounded-full"
              style={{ backgroundColor: color }}
            />
          )}
        </div>
        <span className="truncate text-[15px] font-bold md:text-[16px]" style={{ color }}>
          {short}
        </span>
      </div>
      {standing && standing.rank != null ? (
        <div className="stat-num whitespace-nowrap text-[12px]">
          <span className="font-semibold text-ink-200">{standing.rank}위</span>
          <span className="mx-1 text-ink-600">·</span>
          <span className="text-ink-300">
            {standing.wins}승 {standing.losses}패
          </span>
        </div>
      ) : (
        <div className="text-[12px] text-ink-500">개막 전</div>
      )}
      {form.length > 0 ? (
        <div className={`flex gap-0.5 ${align === "right" ? "flex-row-reverse" : ""}`}>
          {form.map((r, i) => (
            <span
              key={i}
              className={[
                "inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold",
                r === "W"
                  ? "bg-hoop-500/30 text-hoop-300"
                  : "bg-buzzer-500/30 text-buzzer-300",
              ].join(" ")}
            >
              {r}
            </span>
          ))}
        </div>
      ) : (
        <span className="text-[11px] text-ink-500">최근 폼 없음</span>
      )}
    </div>
  );
}

function StyleBlock({
  homeShort,
  awayShort,
  homeColor,
  awayColor,
  homeStyle,
  awayStyle,
  range,
}: {
  homeShort: string;
  awayShort: string;
  homeColor: string;
  awayColor: string;
  homeStyle: TeamStyle;
  awayStyle: TeamStyle;
  range: Record<keyof TeamStyle, { min: number; max: number }>;
}) {
  return (
    <div className="mt-5 border-t border-court-700/50 pt-4">
      <div className="mb-3 text-[11px] uppercase tracking-wider text-ink-500">
        팀 지표 — 리그 내 상대 위치
      </div>
      <div className="space-y-2.5">
        <StyleRow
          label="ORtg"
          hint="100poss당"
          home={homeStyle.offRtg}
          away={awayStyle.offRtg}
          range={range.offRtg}
          homeColor={homeColor}
          awayColor={awayColor}
          fmt={(v) => v.toFixed(1)}
        />
        <StyleRow
          label="DRtg"
          hint="낮을수록 ↑"
          home={homeStyle.defRtg}
          away={awayStyle.defRtg}
          range={range.defRtg}
          homeColor={homeColor}
          awayColor={awayColor}
          fmt={(v) => v.toFixed(1)}
          invert
        />
        <StyleRow
          label="Pace"
          hint="poss/48"
          home={homeStyle.pace}
          away={awayStyle.pace}
          range={range.pace}
          homeColor={homeColor}
          awayColor={awayColor}
          fmt={(v) => v.toFixed(1)}
        />
        <StyleRow
          label="3PA 비중"
          hint="3PA/FGA"
          home={homeStyle.threeRate}
          away={awayStyle.threeRate}
          range={range.threeRate}
          homeColor={homeColor}
          awayColor={awayColor}
          fmt={(v) => `${v.toFixed(1)}%`}
        />
        {Number.isFinite(homeStyle.orebPct) && Number.isFinite(awayStyle.orebPct) && (
          <StyleRow
            label="OReb%"
            hint="공격 리바운드율"
            home={homeStyle.orebPct}
            away={awayStyle.orebPct}
            range={range.orebPct}
            homeColor={homeColor}
            awayColor={awayColor}
            fmt={(v) => `${v.toFixed(1)}%`}
          />
        )}
      </div>
      <p className="mt-3 text-[11px] text-ink-500">
        {homeShort} · {awayShort} — 점 위치 = 리그 min…max 내 상대 위치. 멀수록 매치업에서 부각될 축.
      </p>
    </div>
  );
}

function StyleRow({
  label,
  hint,
  home,
  away,
  range,
  homeColor,
  awayColor,
  fmt,
  invert = false,
}: {
  label: string;
  hint?: string;
  home: number;
  away: number;
  range: { min: number; max: number };
  homeColor: string;
  awayColor: string;
  fmt: (v: number) => string;
  invert?: boolean;
}) {
  const span = range.max - range.min;
  const pct = (v: number) => (span > 0 ? ((v - range.min) / span) * 100 : 50);
  const homePct = pct(home);
  const awayPct = pct(away);
  const homeBetter = invert ? home < away : home > away;
  return (
    <div className="grid grid-cols-[72px_1fr_72px] items-center gap-2 text-[13px]">
      <span
        className="stat-num overflow-hidden text-ellipsis whitespace-nowrap text-right font-semibold"
        style={{ color: homeBetter ? homeColor : "#94a3b8" }}
      >
        {fmt(home)}
      </span>
      <div className="relative">
        <div className="flex items-center justify-between text-[10px] text-ink-500">
          <span>{label}</span>
          {hint && <span className="text-ink-600">{hint}</span>}
        </div>
        <div className="relative mt-1 h-1.5 rounded bg-court-800">
          <span className="absolute left-1/2 top-[-2px] h-[9px] w-px bg-court-600" />
          <span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-court-950"
            style={{ left: `${homePct}%`, backgroundColor: homeColor }}
          />
          <span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-court-950"
            style={{ left: `${awayPct}%`, backgroundColor: awayColor }}
          />
        </div>
      </div>
      <span
        className="stat-num overflow-hidden text-ellipsis whitespace-nowrap font-semibold"
        style={{ color: !homeBetter ? awayColor : "#94a3b8" }}
      >
        {fmt(away)}
      </span>
    </div>
  );
}
