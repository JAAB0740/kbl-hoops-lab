import Link from "next/link";
import { CreatorCard } from "@/components/CreatorCard";
import { FinalsMatchupCard } from "@/components/FinalsMatchupCard";
import { Headlines } from "@/components/Headlines";
import { HeroCards } from "@/components/HeroCards";
import { LeadersCard } from "@/components/LeadersCard";
import { MatchupLab, type MatchupData } from "@/components/MatchupLab";
import { RecentStandoutsHighlight } from "@/components/RecentStandoutsHighlight";
import { Scoreboard } from "@/components/Scoreboard";
import { SemiHighlights } from "@/components/SemiHighlights";
import { StandingsTable } from "@/components/StandingsTable";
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
  const recentStandouts = recentPlayerStandouts(6, 6);

  // Scoreboard/MatchupLab 용 — 경기에 등장하는 팀들의 로고 pre-compute
  const teamShortsInGames = new Set<string>();
  for (const g of ALL_GAMES) {
    teamShortsInGames.add(g.homeShort);
    teamShortsInGames.add(g.awayShort);
  }
  const logos: Record<string, string | null> = {};
  for (const s of teamShortsInGames) logos[s] = teamLogoSrc(s);

  // 시의성 분기 — 다음 미완료 경기 / 최근 종료 경기 비교
  const today = todayKstISO();
  const upcomingAll = [...ALL_GAMES]
    .filter((g) => g.status !== "final" && g.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const nextDate = upcomingAll[0]?.date ?? null;
  const daysToNext = nextDate ? diffDays(today, nextDate) : null;

  // nextDate 의 매치업들 (복수면 MatchupLab 에서 탭)
  const nextDayGames = nextDate
    ? ALL_GAMES.filter(
        (g) => g.date === nextDate && g.status !== "final",
      ).sort((a, b) => a.time.localeCompare(b.time))
    : [];

  // MatchupData pre-compute
  const leagueRange = leagueStyleRange();
  const matchups: MatchupData[] = nextDayGames.map((g) => {
    const standings = standingsAsOf(g.date, g.time);
    const homeStand = standings.find((s) => s.team === g.homeShort) ?? null;
    const awayStand = standings.find((s) => s.team === g.awayShort) ?? null;
    const h2h = headToHead(g.homeShort, g.awayShort, g.date, g.time);
    const narr = buildGameNarratives(g.homeShort, g.awayShort, g.date, g.time)
      .slice(0, 3)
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

  // 시의성: 다음 경기 3일 이내 → MatchupLab 우선, 아니면 Standouts 우선
  const matchupFirst =
    matchups.length > 0 && daysToNext != null && daysToNext <= 3;

  const headlines = generateHeadlines().map((h) => ({
    id: h.id,
    badge: h.badge,
    title: h.title,
    time: h.time,
    link: h.link,
    searchQuery: h.searchQuery,
  }));

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-7xl px-3 py-8 md:px-6">
        {/* 1) 히어로 섹션 (동적) + 시즌 탭 */}
        <section className="mb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="chip border-flame-500/30 bg-flame-500/10 text-flame-400">
                <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
                {hero.chipLabel}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-50 md:text-3xl">
                {hero.title}
              </h1>
              <p className="mt-1.5 text-sm text-ink-300">{hero.subtitle}</p>
              {seasonTabs.length > 1 && (
                <nav className="mt-4 -mx-1 flex flex-wrap gap-1.5">
                  {seasonTabs.map((s) => (
                    <Link
                      key={s.code}
                      href={s.code === current.code ? "/" : `/archive/${s.code}`}
                      className={[
                        "rounded-md px-2.5 py-1 text-[14px] font-medium transition-colors",
                        s.code === current.code
                          ? "bg-flame-500/15 text-flame-400 ring-1 ring-flame-500/30"
                          : "border border-court-700 text-ink-300 hover:bg-court-700/40 hover:text-ink-50",
                      ].join(" ")}
                    >
                      {s.label}
                      {s.code === current.code && (
                        <span className="ml-1 text-[11px] text-ink-500">· 진행 중</span>
                      )}
                    </Link>
                  ))}
                </nav>
              )}
            </div>
            <div className="flex items-center gap-2 text-[14px] text-ink-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="relative inline-flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hoop-500 opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-hoop-500" />
                </span>
                <span>최근 업데이트</span>
              </span>
              <span className="stat-num text-ink-300">
                {fmtFetchedAt((gamesJson as { fetchedAt?: string }).fetchedAt)}
              </span>
            </div>
          </div>
        </section>

        {/* 2) SCOREBOARD — 날짜 네비게이션 + 선택일 경기들 */}
        <section className="mb-6">
          <Scoreboard games={ALL_GAMES} logos={logos} />
        </section>

        {/* 3) 시의성 분기 — MATCHUP LAB / WHAT STOOD OUT */}
        {matchupFirst ? (
          <>
            {matchups.length > 0 && (
              <section className="mb-6">
                <MatchupLab matchups={matchups} logos={logos} />
              </section>
            )}
            {recentStandouts.length > 0 && (
              <section className="mb-6">
                <RecentStandoutsHighlight items={recentStandouts} />
              </section>
            )}
          </>
        ) : (
          <>
            {recentStandouts.length > 0 && (
              <section className="mb-6">
                <RecentStandoutsHighlight items={recentStandouts} />
              </section>
            )}
            {matchups.length > 0 && (
              <section className="mb-6">
                <MatchupLab matchups={matchups} logos={logos} />
              </section>
            )}
          </>
        )}

        {/* 챔결 매치업 분석 (있을 때만) */}
        {(status.stage === "final-await" || status.stage === "final-running") && (
          <section className="mb-6">
            <FinalsMatchupCard
              finalSeries={status.finalSeries}
              daysToNext={status.daysToNext}
            />
          </section>
        )}

        {/* 4) LEAGUE PULSE — 다이나믹 Hero 카드 4종 */}
        <section className="mb-8">
          <div className="mb-3">
            <span className="chip border-neon-500/40 bg-neon-500/15 text-neon-400">
              <span className="h-1.5 w-1.5 rounded-full bg-neon-500" />
              LEAGUE PULSE
            </span>
            <h2 className="mt-1.5 text-base font-bold tracking-tight text-ink-50">
              현재 리그의 맥박
            </h2>
          </div>
          <HeroCards cards={heroCards} />
        </section>

        {/* 5) 4강 하이라이트 + 정규리그 TOP 6 */}
        <section className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
          <SemiHighlights semiSeries={status.semiSeries} />
          <StandingsTable rows={STANDINGS} take={6} />
        </section>

        {/* 6) 스탯 리더 3종 */}
        <section className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <LeadersCard
            title="득점 리더"
            subtitle="정규시즌 PPG TOP 5"
            leaders={SCORING_LEADERS}
            accent="flame"
          />
          <LeadersCard
            title="어시스트 리더"
            subtitle="정규시즌 APG TOP 5"
            leaders={ASSIST_LEADERS}
            accent="neon"
          />
          <LeadersCard
            title="리바운드 리더"
            subtitle="정규시즌 RPG TOP 5"
            leaders={REBOUND_LEADERS}
            accent="hoop"
          />
        </section>

        {/* 7) 뉴스 + 제작자 카드 */}
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
          <Headlines items={headlines} />
          <CreatorCard />
        </section>

        <footer className="border-t border-court-700/60 pt-4 md:pt-6 text-center text-[12px] md:text-[14px] text-ink-500">
          <p>
            데이터 출처: KBL 공식 API · 평일 21:30 / 주말 16:30 자동 갱신
          </p>
        </footer>
      </main>
    </div>
  );
}

function fmtFetchedAt(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const mo = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const da = String(kst.getUTCDate()).padStart(2, "0");
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${y}-${mo}-${da} ${hh}:${mm} KST`;
}
