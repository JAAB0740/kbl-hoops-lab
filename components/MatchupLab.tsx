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
  highlights: string[];
}

/**
 * MATCHUP LAB — compact 매치업 프리뷰 (홈 2열 pair 좌측).
 *
 *  - 헤더 1줄 (chip + 날짜/시간 + 비교 링크)
 *  - 다중 매치업이면 상단 탭 (한 줄)
 *  - 지표 3개 (ORtg/DRtg/Pace) bar
 *  - 관전 포인트 2개 max
 *  - 경기 상세 링크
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
  const homeColor = TEAM_COLORS[active.game.homeShort] ?? "#94a3b8";
  const awayColor = TEAM_COLORS[active.game.awayShort] ?? "#94a3b8";

  return (
    <section className="card flex h-full flex-col overflow-hidden">
      {/* 헤더 — 1줄 */}
      <div className="flex items-center gap-2 border-b border-court-700/60 bg-gradient-to-r from-hoop-500/10 via-court-900/0 to-neon-500/10 px-3 py-2 md:px-4">
        <span className="chip border-hoop-500/40 bg-hoop-500/15 text-hoop-400">
          <span className="h-1.5 w-1.5 rounded-full bg-hoop-500" />
          MATCHUP LAB
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] text-ink-400">
          {fmtDate(active.game.date)} · {active.game.time}
        </span>
        <Link
          href="/compare"
          className="shrink-0 text-[12px] font-medium text-flame-400 hover:text-flame-300"
        >
          팀 비교 →
        </Link>
      </div>

      {/* 매치업 탭 */}
      {matchups.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b border-court-700/40 px-3 py-1.5 md:px-4">
          {matchups.map((m, i) => {
            const sel = i === idx;
            return (
              <button
                key={i}
                onClick={() => setIdx(i)}
                className={[
                  "rounded border px-1.5 py-0.5 text-[11px] font-medium transition",
                  sel
                    ? "border-hoop-500/50 bg-hoop-500/15 text-hoop-300"
                    : "border-court-700 bg-court-800/40 text-ink-400 hover:text-ink-200",
                ].join(" ")}
              >
                {m.game.homeShort} <span className="text-ink-600">vs</span> {m.game.awayShort}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:p-4">
        <TeamsHeader data={active} logos={logos} homeColor={homeColor} awayColor={awayColor} />

        {active.homeStyle && active.awayStyle && (
          <StyleBlock
            homeColor={homeColor}
            awayColor={awayColor}
            homeStyle={active.homeStyle}
            awayStyle={active.awayStyle}
            range={active.leagueRange}
          />
        )}

        {active.highlights.length > 0 && (
          <ul className="space-y-1 rounded-md border border-court-700/60 bg-court-800/40 px-2.5 py-2">
            {active.highlights.slice(0, 2).map((h, i) => (
              <li key={i} className="flex items-start gap-1.5 text-[12px] text-ink-100">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-flame-500" />
                <span className="line-clamp-2">{h}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex justify-end">
          <Link
            href={`/games/${encodeURIComponent(active.game.date.replace(/-/g, ""))}-${(active.game.time || "0000").replace(":", "")}-${encodeURIComponent(active.game.homeShort)}-${encodeURIComponent(active.game.awayShort)}`}
            className="rounded-md border border-flame-500/40 bg-flame-500/10 px-2.5 py-1 text-[12px] font-medium text-flame-400 hover:bg-flame-500/20"
          >
            경기 상세 →
          </Link>
        </div>
      </div>
    </section>
  );
}

function TeamsHeader({
  data,
  logos,
  homeColor,
  awayColor,
}: {
  data: MatchupData;
  logos: Record<string, string | null>;
  homeColor: string;
  awayColor: string;
}) {
  const g = data.game;
  return (
    <div className="flex items-center justify-between gap-2">
      <TeamCol
        short={g.homeShort}
        color={homeColor}
        logo={logos[g.homeShort] ?? null}
        standing={data.homeStanding}
        form={data.homeForm}
        align="left"
      />
      <div className="shrink-0 text-center">
        <div className="stat-num text-[13px] font-bold text-ink-300">VS</div>
        {data.h2h.count > 0 ? (
          <div className="mt-0.5 text-[10px] text-ink-500">
            H2H{" "}
            <span className="stat-num" style={{ color: homeColor }}>{data.h2h.aWins}</span>
            {"-"}
            <span className="stat-num" style={{ color: awayColor }}>{data.h2h.bWins}</span>
          </div>
        ) : (
          <div className="mt-0.5 text-[10px] text-ink-500">첫 맞대결</div>
        )}
      </div>
      <TeamCol
        short={g.awayShort}
        color={awayColor}
        logo={logos[g.awayShort] ?? null}
        standing={data.awayStanding}
        form={data.awayForm}
        align="right"
      />
    </div>
  );
}

function TeamCol({
  short,
  color,
  logo,
  standing,
  form,
  align,
}: {
  short: string;
  color: string;
  logo: string | null;
  standing: { rank: number | null; wins: number; losses: number } | null;
  form: ("W" | "L")[];
  align: "left" | "right";
}) {
  const alignClass = align === "right" ? "items-end text-right" : "items-start";
  const rowDir = align === "right" ? "flex-row-reverse" : "";
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-1 ${alignClass}`}>
      <div className={`flex items-center gap-1.5 ${rowDir}`}>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={short} className="h-full w-full object-contain" />
          ) : (
            <span className="h-4 w-4 rounded-full" style={{ backgroundColor: color }} />
          )}
        </div>
        <span className="truncate text-[14px] font-bold" style={{ color }}>
          {short}
        </span>
      </div>
      {standing && standing.rank != null ? (
        <div className="stat-num text-[11px] text-ink-400">
          <span className="font-semibold text-ink-200">{standing.rank}위</span>
          <span className="mx-1 text-ink-600">·</span>
          {standing.wins}승 {standing.losses}패
        </div>
      ) : (
        <div className="text-[11px] text-ink-500">개막 전</div>
      )}
      {form.length > 0 && (
        <div className={`flex gap-0.5 ${rowDir}`}>
          {form.map((r, i) => (
            <span
              key={i}
              className={[
                "inline-flex h-3.5 w-3.5 items-center justify-center rounded text-[9px] font-bold",
                r === "W" ? "bg-hoop-500/30 text-hoop-300" : "bg-buzzer-500/30 text-buzzer-300",
              ].join(" ")}
            >
              {r}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function StyleBlock({
  homeColor,
  awayColor,
  homeStyle,
  awayStyle,
  range,
}: {
  homeColor: string;
  awayColor: string;
  homeStyle: TeamStyle;
  awayStyle: TeamStyle;
  range: Record<keyof TeamStyle, { min: number; max: number }>;
}) {
  return (
    <div className="space-y-1.5">
      <StyleRow
        label="ORtg"
        home={homeStyle.offRtg}
        away={awayStyle.offRtg}
        range={range.offRtg}
        homeColor={homeColor}
        awayColor={awayColor}
        fmt={(v) => v.toFixed(1)}
      />
      <StyleRow
        label="DRtg"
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
        home={homeStyle.pace}
        away={awayStyle.pace}
        range={range.pace}
        homeColor={homeColor}
        awayColor={awayColor}
        fmt={(v) => v.toFixed(1)}
      />
    </div>
  );
}

function StyleRow({
  label,
  home,
  away,
  range,
  homeColor,
  awayColor,
  fmt,
  invert = false,
}: {
  label: string;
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
    <div className="grid grid-cols-[56px_1fr_56px] items-center gap-2 text-[12px]">
      <span
        className="stat-num overflow-hidden text-ellipsis whitespace-nowrap text-right font-semibold"
        style={{ color: homeBetter ? homeColor : "#94a3b8" }}
      >
        {fmt(home)}
      </span>
      <div className="relative">
        <div className="text-[10px] text-ink-500">{label}</div>
        <div className="relative mt-0.5 h-1.5 rounded bg-court-800">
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
