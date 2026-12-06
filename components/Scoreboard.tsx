"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TEAM_COLORS } from "@/lib/data";
import { gameToId, groupByDate, type RawGame } from "@/lib/gamesUtil";

/**
 * 컴팩트 SCOREBOARD — 홈 상단 one-row.
 *
 *  - 월 picker 없음 (전체 일정 페이지로 이동)
 *  - ←어제 / 오늘 / 내일→ 3-chip + 좌우 1일 이동 arrow
 *  - 선택 날짜 매치카드 가로 1행 (overflow-x-auto)
 *  - 빈 날짜면 안내 1줄만
 *  - final 만 상세 링크
 *  - live 상태 임의 생성 없음
 */
export function Scoreboard({
  games,
  logos,
}: {
  games: RawGame[];
  logos: Record<string, string | null>;
}) {
  const todayKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const byDate = useMemo(() => groupByDate(games), [games]);

  const initialDate = useMemo(() => {
    if (byDate.has(todayKey)) return todayKey;
    const allDates = [...byDate.keys()].sort();
    const future = allDates.find((d) => d >= todayKey);
    if (future) return future;
    return allDates.filter((d) => d < todayKey).sort().at(-1) ?? todayKey;
  }, [byDate, todayKey]);

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);

  const yesterday = addDays(todayKey, -1);
  const tomorrow = addDays(todayKey, 1);
  const prevDate = addDays(selectedDate, -1);
  const nextDate = addDays(selectedDate, 1);

  const dayGames = byDate.get(selectedDate) ?? [];

  return (
    <section className="card overflow-hidden">
      {/* 상단 bar */}
      <div className="border-b border-court-700/60 bg-gradient-to-r from-flame-500/10 via-court-900/0 to-hoop-500/10 px-3 py-2 md:px-4">
        {/* 모바일 — 2-row */}
        <div className="md:hidden">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="chip border-flame-500/40 bg-flame-500/15 text-flame-400">
              <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
              SCOREBOARD
            </span>
            <Link
              href="/games"
              className="shrink-0 text-[12px] font-medium text-flame-400 hover:text-flame-300"
            >
              전체 일정 →
            </Link>
          </div>
          <div className="flex items-center justify-center gap-1">
            <DayNavRow
              prev={() => setSelectedDate(prevDate)}
              next={() => setSelectedDate(nextDate)}
              yesterday={yesterday}
              today={todayKey}
              tomorrow={tomorrow}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              byDate={byDate}
            />
          </div>
        </div>

        {/* 데스크탑 — 1-row */}
        <div className="hidden items-center gap-2 md:flex">
          <span className="chip border-flame-500/40 bg-flame-500/15 text-flame-400">
            <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
            SCOREBOARD
          </span>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
            <DayNavRow
              prev={() => setSelectedDate(prevDate)}
              next={() => setSelectedDate(nextDate)}
              yesterday={yesterday}
              today={todayKey}
              tomorrow={tomorrow}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              byDate={byDate}
              showFmt
            />
          </div>
          <Link
            href="/games"
            className="shrink-0 text-[12px] font-medium text-flame-400 hover:text-flame-300"
          >
            전체 일정 →
          </Link>
        </div>
      </div>

      {/* 매치카드 한 줄 */}
      {dayGames.length === 0 ? (
        <div className="px-3 py-3 text-center text-[12px] text-ink-500 md:px-4">
          {fmtShort(selectedDate)} 예정 경기 없음
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto px-3 py-2 [scrollbar-width:thin] md:px-4">
          {dayGames.map((g, i) => (
            <MatchCard key={`${g.date}-${g.time}-${i}`} game={g} logos={logos} />
          ))}
        </div>
      )}
    </section>
  );
}

function addDays(iso: string, delta: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtShort(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  const dow = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${dow})`;
}

function ArrowBtn({ dir, onClick }: { dir: "prev" | "next"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border border-court-700 bg-court-800/60 px-1.5 py-1 text-[12px] text-ink-400 hover:border-court-500 hover:text-ink-100"
      aria-label={dir === "prev" ? "이전 날짜" : "다음 날짜"}
    >
      {dir === "prev" ? "←" : "→"}
    </button>
  );
}

function DayNavRow({
  prev,
  next,
  yesterday,
  today,
  tomorrow,
  selectedDate,
  setSelectedDate,
  byDate,
  showFmt,
}: {
  prev: () => void;
  next: () => void;
  yesterday: string;
  today: string;
  tomorrow: string;
  selectedDate: string;
  setSelectedDate: (d: string) => void;
  byDate: Map<string, RawGame[]>;
  showFmt?: boolean;
}) {
  return (
    <>
      <ArrowBtn dir="prev" onClick={prev} />
      <DayChip
        date={yesterday}
        label="어제"
        selected={selectedDate === yesterday}
        onClick={() => setSelectedDate(yesterday)}
        hasGames={byDate.has(yesterday)}
        showFmt={showFmt}
      />
      <DayChip
        date={today}
        label="오늘"
        selected={selectedDate === today}
        onClick={() => setSelectedDate(today)}
        hasGames={byDate.has(today)}
        emphasize
        showFmt={showFmt}
      />
      <DayChip
        date={tomorrow}
        label="내일"
        selected={selectedDate === tomorrow}
        onClick={() => setSelectedDate(tomorrow)}
        hasGames={byDate.has(tomorrow)}
        showFmt={showFmt}
      />
      <ArrowBtn dir="next" onClick={next} />
    </>
  );
}

function DayChip({
  date,
  label,
  selected,
  onClick,
  hasGames,
  emphasize,
  showFmt,
}: {
  date: string;
  label: string;
  selected: boolean;
  onClick: () => void;
  hasGames: boolean;
  emphasize?: boolean;
  showFmt?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[12px] font-medium transition",
        selected
          ? "border-flame-500/60 bg-flame-500/15 text-flame-300"
          : emphasize
            ? "border-court-600 bg-court-800/60 text-ink-200 hover:border-court-500"
            : "border-court-700 bg-court-800/40 text-ink-400 hover:border-court-600 hover:text-ink-200",
      ].join(" ")}
    >
      <span>{label}</span>
      {showFmt && <span className="stat-num text-ink-500">{fmtShort(date)}</span>}
      {hasGames && (
        <span
          className="h-1 w-1 rounded-full"
          style={{ backgroundColor: selected ? "#fb923c" : "#64748b" }}
        />
      )}
    </button>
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

  // 경기 시작 시간 지났고 scheduled 면 "집계 대기"
  const now = new Date();
  const gameStart = new Date(`${game.date}T${game.time || "19:00"}:00`);
  const pastButNotFinal = !isFinal && !isLive && gameStart.getTime() < now.getTime();

  const inner = (
    <div className="flex h-full w-[180px] min-w-[180px] shrink-0 items-center gap-2 rounded-md border border-court-700 bg-court-800/50 px-2 py-1.5 transition hover:border-court-500">
      {/* 좌측 — 양팀 스택 */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <TeamRow
          short={game.homeShort}
          color={homeColor}
          logo={homeLogo}
          score={isFinal ? game.homeScore : null}
          isWinner={homeWon}
        />
        <TeamRow
          short={game.awayShort}
          color={awayColor}
          logo={awayLogo}
          score={isFinal ? game.awayScore : null}
          isWinner={awayWon}
        />
      </div>
      {/* 우측 — 상태 또는 시간 */}
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-[10px]">
        {isFinal ? (
          <span className="rounded bg-court-900/60 px-1 py-[1px] text-ink-400">종료</span>
        ) : isLive ? (
          <span className="inline-flex items-center gap-1 rounded bg-buzzer-500/10 px-1 py-[1px] font-medium text-buzzer-400">
            <span className="h-1 w-1 animate-pulse rounded-full bg-buzzer-500" />
            LIVE
          </span>
        ) : pastButNotFinal ? (
          <span className="rounded bg-ink-500/10 px-1 py-[1px] text-ink-500">집계 대기</span>
        ) : (
          <span className="rounded bg-flame-500/10 px-1 py-[1px] font-medium text-flame-400">
            {game.time || "예정"}
          </span>
        )}
        <span className="text-ink-600">{game.tag.replace("정규리그", "정규")}</span>
      </div>
    </div>
  );

  if (isFinal) {
    return (
      <Link href={`/games/${gameToId(game)}`} className="shrink-0 block">
        {inner}
      </Link>
    );
  }
  return <div className="shrink-0">{inner}</div>;
}

function TeamRow({
  short,
  color,
  logo,
  score,
  isWinner,
}: {
  short: string;
  color: string;
  logo: string | null;
  score: number | null;
  isWinner: boolean;
}) {
  return (
    <div
      className={[
        "flex items-center justify-between gap-1.5",
        score != null && !isWinner ? "opacity-60" : "",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-center gap-1">
        <div className="flex h-4 w-4 shrink-0 items-center justify-center">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={short} className="h-full w-full object-contain" />
          ) : (
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: color }}
            />
          )}
        </div>
        <span
          className="truncate text-[12px] font-semibold"
          style={{ color: isWinner ? color : undefined }}
        >
          {short}
        </span>
      </div>
      <div className="shrink-0">
        {score != null ? (
          <span
            className={[
              "stat-num text-[14px] font-bold",
              isWinner ? "" : "text-ink-400",
            ].join(" ")}
            style={{ color: isWinner ? color : undefined }}
          >
            {score}
          </span>
        ) : (
          <span className="text-[11px] text-ink-500">—</span>
        )}
      </div>
    </div>
  );
}
