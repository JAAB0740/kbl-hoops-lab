import Link from "next/link";
import { CreatorCard } from "@/components/CreatorCard";
import { FinalsMatchupCard } from "@/components/FinalsMatchupCard";
import { Headlines } from "@/components/Headlines";
import { HeroCards } from "@/components/HeroCards";
import { LeadersTabs } from "@/components/LeadersTabs";
import { MatchupLab, type MatchupData } from "@/components/MatchupLab";
import { Scoreboard } from "@/components/Scoreboard";
import { SemiHighlights } from "@/components/SemiHighlights";
import { StandingsTable } from "@/components/StandingsTable";
import { StandoutList } from "@/components/StandoutList";
import {
  ASSIST_LEADERS,
  REBOUND_LEADERS,
  SCORING_LEADERS,
  STANDINGS,
} from "@/lib/data";
import { generateHeadlines } from "@/lib/autoHeadlines";
import { buildGameNarratives } from "@/lib/gameNarrative";
import {
  ALL_GAMES,
  headToHead,
  standingsAsOf,
  teamRecentForm,
} from "@/lib/gamesUtil";
import { buildHeroCards } from "@/lib/heroCards";
import { getHeroCopy, getSeasonStatus } from "@/lib/seasonStatus";
import { recentPlayerStandouts } from "@/lib/standout";
import { getCurrentSeason } from "@/lib/kblSeason";
import { listPlayersSeasons } from "@/lib/playersSeasonData";
import { teamLogoSrc } from "@/lib/teamLogos";
import { getTeamStyle, leagueStyleRange } from "@/lib/teamStyle";
import gamesJson from "../data/season/49/games.json";
import teamAdvancedJson from "../data/season/49/team-advanced.json";

function todayKstISO(): string {
  const d = new Date();
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function diffDays(fromISO: string, toISO: string): number {
  const a = new Date(fromISO + "T00:00:00Z").getTime();
  const b = new Date(toISO + "T00:00:00Z").getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export default function DashboardPage() {
  const current = getCurrentSeason();
  const seasons = listPlayersSeasons(current.code);
  const seasonTabs = [...seasons];
  if (!seasonTabs.some((s) => s.code === current.code)) {
    const n = parseInt(current.code, 10);
    const startYear = 2025 + (n - 47) / 2;
    seasonTabs.unshift({
      code: current.code,
      label: `${startYear}-${String(startYear + 1).slice(-2)}`,
      startYear,
      isCurrent: true,
    });
  }
  const status = getSeasonStatus();
  const hero = getHeroCopy(status);
  const heroCards = buildHeroCards();
  const recentStandouts = recentPlayerStandouts(6, 5);

  const teamShortsInGames = new Set<string>();
  for (const g of ALL_GAMES) {
    teamShortsInGames.add(g.homeShort);
    teamShortsInGames.add(g.awayShort);
  }
  const logos: Record<string, string | null> = {};
  for (const s of teamShortsInGames) logos[s] = teamLogoSrc(s);

  // MatchupLab 데이터: 시작 시간 지나지 않은 미완료 경기만.
  const now = Date.now();
  const nowKey = todayKstISO();
  const upcoming = [...ALL_GAMES]
    .filter((g) => {
      if (g.status === "final") return false;
      if (g.date < nowKey) return false;
      const start = new Date(`${g.date}T${g.time || "19:00"}:00+09:00`).getTime();
      return start > now;
    })
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const nextDate = upcoming[0]?.date ?? null;
  const nextDayGames = nextDate
    ? upcoming.filter((g) => g.date === nextDate)
    : [];

  // 집계 대기: 오늘/과거에 아직 final 아닌 scheduled 경기 개수
  const pendingCount = ALL_GAMES.filter((g) => {
    if (g.status === "final") return false;
    const start = new Date(`${g.date}T${g.time || "19:00"}:00+09:00`).getTime();
    return start <= now && g.date >= nowKey;
  }).length;

  const leagueRange = leagueStyleRange();
  const matchups: MatchupData[] = nextDayGames.map((g) => {
    const standings = standingsAsOf(g.date, g.time);
    const homeStand = standings.find((s) => s.team === g.homeShort) ?? null;
    const awayStand = standings.find((s) => s.team === g.awayShort) ?? null;
    const h2h = headToHead(g.homeShort, g.awayShort, g.date, g.time);
    const narr = buildGameNarratives(g.homeShort, g.awayShort, g.date, g.time)
      .slice(0, 2)
      .map((n) => n.text);
    return {
      game: g,
      homeStanding: homeStand
        ? { rank: homeStand.rank, wins: homeStand.wins, losses: homeStand.losses }
        : null,
      awayStanding: awayStand
        ? { rank: awayStand.rank, wins: awayStand.wins, losses: awayStand.losses }
        : null,
      homeForm: teamRecentForm(g.homeShort, 5, g.date, g.time),
      awayForm: teamRecentForm(g.awayShort, 5, g.date, g.time),
      h2h: { aWins: h2h.aWins, bWins: h2h.bWins, count: h2h.games.length },
      homeStyle: getTeamStyle(g.homeShort),
      awayStyle: getTeamStyle(g.awayShort),
      leagueRange,
      highlights: narr,
    };
  });

  const headlines = generateHeadlines().map((h) => ({
    id: h.id,
    badge: h.badge,
    title: h.title,
    time: h.time,
    link: h.link,
    searchQuery: h.searchQuery,
  }));

  const leadersTabs = [
    { key: "score", label: "득점", subtitle: "PPG TOP 5", leaders: SCORING_LEADERS, accent: "flame" as const },
    { key: "ast", label: "어시스트", subtitle: "APG TOP 5", leaders: ASSIST_LEADERS, accent: "neon" as const },
    { key: "reb", label: "리바운드", subtitle: "RPG TOP 5", leaders: REBOUND_LEADERS, accent: "hoop" as const },
  ];

  const daysToNext = nextDate ? diffDays(nowKey, nextDate) : null;

  // 최신 반영 경기 — fetchedAt 캡션의 "최신 X" 노출용. 가장 최근 final 경기 (date+time 내림차순).
  const latestFinal = [...ALL_GAMES]
    .filter((g) => g.status === "final")
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
  const latestFinalLabel = latestFinal
    ? `${latestFinal.date.slice(5).replace("-", "/")} ${latestFinal.homeShort} vs ${latestFinal.awayShort}`
    : null;

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-7xl px-3 py-4 md:px-6 md:py-5">
        {/* 1) Hero — compact 1줄 */}
        <section className="mb-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="chip border-flame-500/30 bg-flame-500/10 text-flame-400">
                <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
                {hero.chipLabel}
              </span>
              <h1 className="truncate text-lg font-bold tracking-tight text-ink-50 md:text-xl">
                {hero.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-ink-500" aria-hidden />
                <span>평일 21:30 · 주말 16:30 갱신</span>
              </span>
              <span
                className="stat-num text-ink-200"
                title="KBL 일정/박스스코어 수집 시각"
              >
                수집 {fmtFetchedAt((gamesJson as { fetchedAt?: string }).fetchedAt)}
              </span>
              {latestFinalLabel && (
                <span
                  className="text-ink-300"
                  title="데이터에 반영된 가장 최근 종료 경기"
                >
                  · 최신 {latestFinalLabel}
                </span>
              )}
              <span
                className="stat-num text-ink-400"
                title="팀·선수 advanced 집계가 포함한 마지막 재계산 시각"
              >
                · 집계 {fmtFetchedAt((teamAdvancedJson as { fetchedAt?: string }).fetchedAt)}
              </span>
            </div>
          </div>
          {seasonTabs.length > 1 && (
            <nav className="mt-2 -mx-1 flex flex-wrap gap-1">
              {seasonTabs.map((s) => (
                <Link
                  key={s.code}
                  href={s.code === current.code ? "/" : `/archive/${s.code}`}
                  className={[
                    "rounded-md px-2 py-0.5 text-[12px] font-medium transition-colors",
                    s.code === current.code
                      ? "bg-flame-500/15 text-flame-400 ring-1 ring-flame-500/30"
                      : "border border-court-700 text-ink-400 hover:bg-court-700/40 hover:text-ink-50",
                  ].join(" ")}
                >
                  {s.label}
                  {s.code === current.code && (
                    <span className="ml-1 text-[11px] text-ink-300">· 진행 중</span>
                  )}
                </Link>
              ))}
            </nav>
          )}
        </section>

        {/* 2) SCOREBOARD */}
        <section className="mb-3">
          <Scoreboard games={ALL_GAMES} logos={logos} todayKey={nowKey} />
        </section>

        {/* 3) LEAGUE PULSE */}
        <section className="mb-3">
          <div className="mb-1.5">
            <span className="chip border-neon-500/40 bg-neon-500/15 text-neon-400">
              <span className="h-1.5 w-1.5 rounded-full bg-neon-500" />
              LEAGUE PULSE
            </span>
          </div>
          <HeroCards cards={heroCards} />
        </section>

        {/* 챔결 매치업 분석 (있을 때만) */}
        {(status.stage === "final-await" || status.stage === "final-running") && (
          <section className="mb-3">
            <FinalsMatchupCard
              finalSeries={status.finalSeries}
              daysToNext={status.daysToNext}
            />
          </section>
        )}

        {/* 4) MATCHUP LAB | WHAT STOOD OUT — 2열 pair */}
        <section className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {matchups.length > 0 ? (
            <MatchupLab matchups={matchups} logos={logos} seasonCode={current.code} />
          ) : (
            <MatchupPendingCard
              pendingCount={pendingCount}
              daysToNext={daysToNext}
            />
          )}
          <StandoutList items={recentStandouts} />
        </section>

        {/* 5) 순위 TOP 6 + 시즌 기록 리더 — 2열 pair */}
        <section className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <StandingsTable rows={STANDINGS} take={6} />
          <LeadersTabs tabs={leadersTabs} />
        </section>

        {/* 4강 하이라이트 (있을 때만, PO 단계) */}
        {status.semiSeries.length > 0 && (
          <section className="mb-3">
            <SemiHighlights semiSeries={status.semiSeries} />
          </section>
        )}

        {/* 6) 뉴스 (있을 때만) */}
        {headlines.length > 0 && (
          <section className="mb-3">
            <Headlines items={headlines} />
          </section>
        )}

        {/* Footer + ABOUT 통합 */}
        <footer className="mt-4 border-t border-court-700/60 pt-4">
          <CreatorCard />
          <p className="mt-3 text-center text-[12px] text-ink-400">
            데이터 출처: KBL 공식 API · 평일 21:30 / 주말 16:30 자동 갱신
          </p>
        </footer>
      </main>
    </div>
  );
}

function MatchupPendingCard({
  pendingCount,
  daysToNext,
}: {
  pendingCount: number;
  daysToNext: number | null;
}) {
  const hasPending = pendingCount > 0;
  const title = hasPending
    ? "경기 종료 — 결과 수집 대기"
    : daysToNext != null
      ? `다음 매치업 D-${daysToNext}`
      : "예정된 경기 없음";
  const caption = hasPending
    ? `${pendingCount}경기 종료 · 다음 데이터 갱신 (평일 21:30~) 대기 중`
    : daysToNext != null
      ? "스케줄 로드됨 — 경기일 임박 시 프리뷰 표시"
      : "시즌 일정 종료";
  return (
    <section className="card flex h-full flex-col items-center justify-center overflow-hidden px-4 py-6 text-center">
      <span className="chip mb-2 border-hoop-500/40 bg-hoop-500/15 text-hoop-400">
        <span className="h-1.5 w-1.5 rounded-full bg-hoop-500" />
        MATCHUP LAB
      </span>
      <div className="text-[14px] font-semibold text-ink-100">{title}</div>
      <div className="mt-1 text-[12px] text-ink-400">{caption}</div>
    </section>
  );
}

function fmtFetchedAt(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const mo = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const da = String(kst.getUTCDate()).padStart(2, "0");
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${mo}-${da} ${hh}:${mm} KST`;
}
