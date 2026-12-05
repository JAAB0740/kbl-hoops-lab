"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { TEAM_COLORS } from "@/lib/data";
import {
  countdownTo,
  firstGameDateInMonth,
  gameToId,
  groupByDate,
  seasonMonths,
  type RawGame,
} from "@/lib/gamesUtil";
import { DateStrip } from "@/components/DateStrip";

/**
 * 가로 컴팩트 스코어보드 — 홈 상단 "오늘의 경기" 영역.
 *
 *  - KST 오늘 날짜 기본값, 빈 날짜면 가장 가까운 경기일로 자동 점프
 *  - 좌우 날짜 strip (DateStrip 재사용)
 *  - 선택 날짜 경기들 가로 스크롤 — compact match card
 *  - final 경기만 상세 링크, 예정/live 는 클릭 비활성
 *  - live 상태 임의 생성 안 함 (games.json status 만 신뢰)
 */
export function Scoreboard({
  games,
  logos,
}: {
  games: RawGame[];
  /** short → logo URL. server 에서 pre-compute 해 전달 */
  logos: Record<string, string | null>;
}) {
  const todayKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const byDate = useMemo(() => groupByDate(games), [games]);
  const months = useMemo(() => seasonMonths(games), [games]);

  const rangeStart = games.length > 0 ? [...games].sort((a, b) => a.date.localeCompare(b.date))[0].date : todayKey;
  const rangeEnd = games.length > 0 ? [...games].sort((a, b) => b.date.localeCompare(a.date))[0].date : todayKey;

  // 초기 날짜: 오늘에 경기 있으면 오늘, 없으면 가장 가까운 경기일
  const initialDate = useMemo(() => {
    if (byDate.has(todayKey)) return todayKey;
    const allDates = [...byDate.keys()].sort();
    // 오늘 이후 가장 가까운 날
    const future = allDates.find((d) => d >= todayKey);
    if (future) return future;
    // 미래 없으면 가장 최근 과거
    const past = allDates.filter((d) => d < todayKey).sort().at(-1);
    return past ?? todayKey;
  }, [byDate, todayKey]);

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);

  // 선택 날짜 변경 시 경기 없으면 가장 가까운 날짜로 자동 이동
  function handleSelect(d: string) {
    if (byDate.has(d)) {
      setSelectedDate(d);
      return;
    }
    const allDates = [...byDate.keys()].sort();
    const future = allDates.find((x) => x >= d);
    const past = [...allDates].reverse().find((x) => x < d);
    // 가까운 쪽 선택
    const pick = future && past
      ? Math.abs(Date.parse(future) - Date.parse(d)) <= Math.abs(Date.parse(past) - Date.parse(d))
        ? future : past
      : future ?? past ?? d;
    setSelectedDate(pick);
  }

  const gameCountByDate = useMemo(() => {
    const m = new Map<string, number>();
    for (const [k, v] of byDate) m.set(k, v.length);
    return m;
  }, [byDate]);

  const dayGames = byDate.get(selectedDate) ?? [];

  return (
    <section className="card overflow-hidden">
      {/* 헤더 */}
      <div className="border-b border-court-700/60 bg-gradient-to-r from-flame-500/10 via-court-900/0 to-hoop-500/10 px-4 py-3 md:px-5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="chip border-flame-500/40 bg-flame-500/15 text-flame-400">
              <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
              SCOREBOARD
            </span>
            <h2 className="mt-1.5 text-base font-bold tracking-tight text-ink-50">
              오늘의 경기
            </h2>
          </div>
          <Link
            href="/games"
            className="text-[13px] font-medium text-flame-400 hover:text-flame-300"
          >
            전체 일정 →
          </Link>
        </div>
      </div>

      {/* DateStrip 재사용 */}
      <div className="px-2 pt-2 md:px-3">
        <DateStrip
          selectedDate={selectedDate}
          onSelect={handleSelect}
          gameCountByDate={gameCountByDate}
          seasonMonths={months}
          monthJumpTarget={(ym) => firstGameDateInMonth(ym, games) ?? `${ym}-01`}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
        />
      </div>

      {/* 선택 날짜 매치카드 가로 스크롤 */}
      <MatchRow games={dayGames} logos={logos} selectedDate={selectedDate} />
    </section>
  );
}

function MatchRow({
  games,
  logos,
  selectedDate,
}: {
  games: RawGame[];
  logos: Record<string, string | null>;
  selectedDate: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // 날짜 바뀌면 좌측으로 리셋
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  }, [selectedDate]);

  if (games.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-[13px] text-ink-500 md:px-6">
        이 날 예정된 경기가 없습니다.
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="flex gap-2 overflow-x-auto px-3 pb-4 pt-1 [scrollbar-width:thin] md:px-5"
    >
      {games.map((g, i) => (
        <MatchCard key={`${g.date}-${g.time}-${i}`} game={g} logos={logos} />
      ))}
    </div>
  );
}

function MatchCard({
  game,
  logos,
}: {
  game: RawGame;
  logos: Record<string, string | null>;
}) {
  const homeColor = TEAM_COLORS[game.homeShort] ?? "#94a3b8";
  const awayColor = TEAM_COLORS[game.awayShort] ?? "#94a3b8";
  const homeLogo = logos[game.homeShort] ?? null;
  const awayLogo = logos[game.awayShort] ?? null;

  const isFinal = game.status === "final";
  const isLive = game.status === "live";
  const homeWon = isFinal && (game.homeScore ?? 0) > (game.awayScore ?? 0);
  const awayWon = isFinal && (game.awayScore ?? 0) > (game.homeScore ?? 0);

  const inner = (
    <div className="flex h-full w-[220px] min-w-[220px] shrink-0 flex-col justify-between rounded-lg border border-court-700 bg-court-800/50 p-3 transition hover:border-court-500">
      {/* 상단 — 태그 + 상태 */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <span className="text-[10px] uppercase tracking-wider text-ink-500">
          {game.tag}
        </span>
        <StatusChip game={game} isFinal={isFinal} isLive={isLive} />
      </div>

      {/* 중단 — 양 팀 2행 */}
      <div className="space-y-1.5">
        <TeamRow
          short={game.homeShort}
          color={homeColor}
          logo={homeLogo}
          score={isFinal ? game.homeScore : null}
          isWinner={homeWon}
          isScheduled={!isFinal && !isLive}
        />
        <TeamRow
          short={game.awayShort}
          color={awayColor}
          logo={awayLogo}
          score={isFinal ? game.awayScore : null}
          isWinner={awayWon}
          isScheduled={!isFinal && !isLive}
        />
      </div>

      {/* 하단 — 시간/카운트다운 or stadium */}
      <div className="mt-2 flex items-center justify-between text-[11px] text-ink-500">
        <span>{game.time || "—"}</span>
        {!isFinal && !isLive && (
          <span className="stat-num text-flame-400/80">
            {countdownTo(game.date, game.time)}
          </span>
        )}
        {isFinal && game.stadium && (
          <span className="truncate text-ink-600">{game.stadium}</span>
        )}
      </div>
    </div>
  );

  // final 만 상세 링크
  if (isFinal) {
    return (
      <Link href={`/games/${gameToId(game)}`} className="shrink-0 block">
        {inner}
      </Link>
    );
  }
  return <div className="shrink-0">{inner}</div>;
}

function StatusChip({
  game,
  isFinal,
  isLive,
}: {
  game: RawGame;
  isFinal: boolean;
  isLive: boolean;
}) {
  if (isFinal) {
    return (
      <span className="rounded border border-court-700 bg-court-900/60 px-1.5 py-0.5 text-[10px] text-ink-400">
        종료
      </span>
    );
  }
  if (isLive) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-buzzer-500/40 bg-buzzer-500/10 px-1.5 py-0.5 text-[10px] font-medium text-buzzer-400">
        <span className="h-1 w-1 animate-pulse rounded-full bg-buzzer-500" />
        LIVE
      </span>
    );
  }
  return (
    <span className="rounded border border-flame-500/30 bg-flame-500/10 px-1.5 py-0.5 text-[10px] font-medium text-flame-400">
      {game.time || "예정"}
    </span>
  );
}

function TeamRow({
  short,
  color,
  logo,
  score,
  isWinner,
  isScheduled,
}: {
  short: string;
  color: string;
  logo: string | null;
  score: number | null;
  isWinner: boolean;
  isScheduled: boolean;
}) {
  return (
    <div
      className={[
        "flex items-center justify-between gap-2",
        score != null && !isWinner ? "opacity-60" : "",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <div className="flex h-5 w-5 shrink-0 items-center justify-center">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={short} className="h-full w-full object-contain" />
          ) : (
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: color }}
            />
          )}
        </div>
        <span
          className="truncate text-[14px] font-semibold"
          style={{ color: isWinner ? color : undefined }}
        >
          {short}
        </span>
      </div>
      <div className="shrink-0">
        {score != null ? (
          <span
            className={[
              "stat-num text-[17px] font-bold",
              isWinner ? "" : "text-ink-400",
            ].join(" ")}
            style={{ color: isWinner ? color : undefined }}
          >
            {score}
          </span>
        ) : (
          <span className={isScheduled ? "text-[13px] text-ink-500" : "text-[13px] text-ink-400"}>
            —
          </span>
        )}
      </div>
    </div>
  );
}
