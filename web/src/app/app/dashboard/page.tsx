"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  ScrollText,
  Keyboard,
  MessageCircleQuestion,
  Building2,
  ClipboardCheck,
  Globe,
  Sprout,
  ChevronRight,
  Bookmark,
  FileLock2,
  Flame,
  GraduationCap,
  HelpCircle,
  Landmark,
  Loader2,
  Map,
  Newspaper,
  Radio,
  Shield,
  Target,
  Trophy,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// recharts is heavy; load it only once the dashboard has data to plot.
const PerformanceChart = dynamic(
  () => import("@/components/dashboard/performance-chart").then((m) => m.PerformanceChart),
  { ssr: false, loading: () => <Skeleton className="h-56 w-full" /> },
);
import { useT } from "@/lib/i18n/language-context";
import { useCurrentProfile } from "@/lib/queries/profile";
import { useLeaderboard } from "@/lib/queries/leaderboard";
import { useCategories } from "@/lib/queries/taxonomy";
import { LiveClassTeaser } from "@/components/dashboard/live-class-teaser";
import { NamePromptDialog, shouldAskForName } from "@/components/dashboard/name-prompt-dialog";
import { PhonePromptDialog, shouldAskForPhone } from "@/components/dashboard/phone-prompt-dialog";
import { MajorMinorDialog } from "@/components/dashboard/major-minor-dialog";
import { useRoomsList } from "@/lib/queries/rooms";
import { useStartMistakePractice } from "@/lib/queries/mistakes";
import { useTodaysDailyQuiz } from "@/lib/queries/daily-quiz";
import { useMarkNoticeRead, useUnreadNotices } from "@/lib/queries/notices";
import { useBadgeStats, BADGE_DEFS, currentTier } from "@/lib/badges";
import { convertGregorianToBs, formatBs, formatWeekday } from "@/lib/calendar/convert";
import {
  useContinueAttempt,
  useMistakeBankSummary,
  useRecentPerformance,
} from "@/lib/queries/dashboard";
import { formatStartsIn, formatScheduledTime } from "@/lib/format-starts-in";

// Same lookup as /app/categories, kept in sync there - dashboard quick
// actions show categories directly instead of a single "Exams" tile
// that led to an intermediate listing page.
const CATEGORY_ICONS: Record<string, typeof Shield> = {
  shield: Shield,
  "grad-cap": GraduationCap,
  bank: Landmark,
  "file-lock": FileLock2,
};

// Falls back to a slug hint so categories without an icon set in the CMS
// don't all render as the same shield.
function categoryIcon(cat: { icon: string | null; slug: string }) {
  if (cat.icon && CATEGORY_ICONS[cat.icon] && cat.icon !== "shield") return CATEGORY_ICONS[cat.icon];
  const slug = cat.slug.toLowerCase();
  if (slug.includes("agri") || slug.includes("veter")) return Sprout;
  if (slug.includes("current")) return Globe;
  if (slug.includes("pretest") || slug.includes("test")) return ClipboardCheck;
  if (slug.includes("sanstha") || slug.includes("sangathit")) return Building2;
  if (slug.includes("loksewa")) return Landmark;
  return CATEGORY_ICONS[cat.icon ?? ""] ?? Shield;
}

// A small, fixed rotation of the app's own brand accents (never a rainbow
// gradient) so tiles read as distinct posts at a glance instead of a wall
// of identical ink icons.
const TILE_ACCENTS = ["text-secondary-fg", "text-correct-fg", "text-flag-fg", "text-foreground"];
function tileAccent(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TILE_ACCENTS[h % TILE_ACCENTS.length];
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 font-data text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
      {children}
      <span className="h-px flex-1 border-t border-dashed border-border" />
    </h2>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { t, language } = useT();
  const { profile, user, isLoading: profileLoading } = useCurrentProfile();
  const { data: categories } = useCategories();
  const { data: mistakes } = useMistakeBankSummary();
  const startMistakePractice = useStartMistakePractice();
  const [mistakePracticeError, setMistakePracticeError] = useState<string | null>(null);
  const { data: dailyQuiz } = useTodaysDailyQuiz();
  const { data: notices } = useUnreadNotices();
  const markNoticeRead = useMarkNoticeRead();

  useEffect(() => {
    notices?.forEach((n) => markNoticeRead.mutate(n.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notices]);

  async function handlePracticeMistakes() {
    setMistakePracticeError(null);
    try {
      const setId = await startMistakePractice.mutateAsync();
      router.push(`/app/play/${setId}`);
    } catch (e) {
      setMistakePracticeError((e as Error).message);
    }
  }
  const { data: leaderboard } = useLeaderboard("week", null);
  const { data: performance } = useRecentPerformance();
  const { data: continueAttempt } = useContinueAttempt();
  const { data: rooms } = useRoomsList();

  const liveRoom = rooms?.find((r) => r.status === "live");
  const nextScheduledRoom = rooms
    ?.filter((r) => r.status === "scheduled" && r.scheduled_at)
    .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())[0];

  // formatStartsIn reads Date.now() itself, so without a re-render
  // ticking it over, "starts in 45 min" would just sit there stale
  // until something else happened to refresh the page.
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (!nextScheduledRoom) return;
    const id = setInterval(() => forceTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [nextScheduledRoom]);

  const displayName = profile
    ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Student"
    : "";

  const [nameAsked, setNameAsked] = useState(false);
  const [phoneAsked, setPhoneAsked] = useState(false);
  useEffect(() => {
    setNameAsked(shouldAskForName());
    setPhoneAsked(shouldAskForPhone());
  }, []);

  const todayBs = useMemo(() => {
    const now = new Date();
    return convertGregorianToBs(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const { data: badgeStats } = useBadgeStats();
  const earnedBadgeCount = badgeStats
    ? BADGE_DEFS.filter((def) => currentTier(def, badgeStats) > 0).length
    : 0;

  return (
    <>
      {/* MajorMinorDialog is now the sole forced onboarding step, it
          sets onboarding_complete itself, and also drives
          preferred_category_ids, so a separate "which categories do
          you want to see" ask right before it would just be the same
          question twice. Gating on major_category_id alone (not
          onboarding_complete) also correctly re-asks it for anyone who
          finished the old onboarding before this field existed. */}
      {user && profile && !profile.major_category_id && (
        <MajorMinorDialog userId={user.id} onClose={() => {}} />
      )}
      {user && profile && profile.major_category_id &&
        (!profile.first_name?.trim() || profile.first_name.trim().toLowerCase() === "aspirant") && nameAsked && (
        <NamePromptDialog userId={user.id} onClose={() => setNameAsked(false)} />
      )}
      {user && profile && profile.major_category_id &&
        profile.first_name?.trim() && profile.first_name.trim().toLowerCase() !== "aspirant" &&
        !profile.phone && phoneAsked && (
          <PhonePromptDialog userId={user.id} onClose={() => setPhoneAsked(false)} />
        )}
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pb-10 lg:grid-cols-3 lg:gap-6 lg:pb-16">
      <div className="min-w-0 space-y-6 lg:col-span-2 lg:space-y-4">
        {/* Greeting strip */}
        <div className="space-y-3 lg:space-y-2">
          <div>
            <p className="lang-ne text-sm font-semibold text-muted-foreground">
              {formatWeekday(todayBs.weekday, "ne")}, {formatBs(todayBs.bs, "ne")}
            </p>
            <p className={`mt-1 font-headline text-3xl font-semibold leading-tight sm:text-4xl ${language === "ne" ? "lang-ne" : "lang-en"}`}>
              {profileLoading ? (
                <Loader2 className="inline size-6 animate-spin text-muted-foreground" />
              ) : (
                <>
                  {t("dashboard.greeting")}, {displayName}
                </>
              )}
            </p>
          </div>
          {((profile?.streak_days ?? 0) > 0 || earnedBadgeCount > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {(profile?.streak_days ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-flag/40 bg-flag/10 px-3 py-1 text-xs font-semibold text-flag-fg">
                  <Flame className="size-3.5" /> {profile!.streak_days} day streak
                </span>
              )}
              {earnedBadgeCount > 0 && (
                <Link
                  href="/app/progress"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold hover:bg-muted/40"
                >
                  <Award className="size-3.5" /> {earnedBadgeCount} badge{earnedBadgeCount === 1 ? "" : "s"}
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Live contest banner, only shown when a contest is actually live */}
        {liveRoom && (
          <Card className="flex items-center justify-between border-ink bg-ink p-4 text-paper">
            <div className="flex items-center gap-3">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-secondary" />
              </span>
              <div>
                <p className={`text-sm font-semibold ${language === "ne" ? "lang-ne" : ""}`}>
                  Live now: {language === "ne" ? liveRoom.title_ne : liveRoom.title_en}
                </p>
              </div>
            </div>
            <Button asChild variant="inverted" size="sm">
              <Link href={`/app/rooms/${liveRoom.id}`}>Join contest</Link>
            </Button>
          </Card>
        )}

        {/* Live class teaser, only shown when one's scheduled/live */}
        <LiveClassTeaser />

        {/* Continue where you left off, real, only shown if an in-progress attempt exists */}
        {continueAttempt && (
          <Card className="border-0 bg-ink p-5 text-paper">
            <p className="font-data text-[11px] font-semibold uppercase tracking-widest text-flag">
              Continue where you left off
            </p>
            <p className="mt-1 font-headline text-lg font-semibold">
              {language === "ne"
                ? (continueAttempt.attempt.question_sets as { title_ne: string })?.title_ne
                : (continueAttempt.attempt.question_sets as { title_en: string })?.title_en}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-flag"
                style={{
                  width: `${continueAttempt.total > 0 ? (continueAttempt.answered / continueAttempt.total) * 100 : 0}%`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="font-data text-paper/80">{continueAttempt.answered}/{continueAttempt.total} answered</span>
              <Button asChild variant="inverted" size="sm">
                <Link href={`/app/play/${continueAttempt.attempt.set_id}`}>Resume</Link>
              </Button>
            </div>
          </Card>
        )}

        {/* Syllabus: one box, opens the full official scheme */}
        <Link href="/app/syllabus" className="block">
          <Card className="flex items-center gap-4 border-secondary/25 bg-secondary/5 p-4 transition-all hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-sm sm:p-5 lg:p-3.5">
            <ScrollText className="size-8 shrink-0 text-secondary-fg" strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Loksewa syllabus</p>
              <p className="truncate text-xs text-muted-foreground">Kharidar, Nayab Subba, Section Officer and more</p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Card>
        </Link>

        {/* Typing test: Computer Skill Test practice */}
        <Link href="/app/typing" className="block">
          <Card className="flex items-center gap-4 border-secondary/25 bg-secondary/5 p-4 transition-all hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-sm sm:p-5 lg:p-3.5">
            <Keyboard className="size-8 shrink-0 text-secondary-fg" strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Typing test</p>
              <p className="truncate text-xs text-muted-foreground">Nepali and English, for the Computer Skill Test</p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Card>
        </Link>

        {/* Ask & Answer: community questions, answered by peers and the team */}
        <Link href="/app/community" className="block lg:hidden">
          <Card className="flex items-center gap-4 border-secondary/25 bg-secondary/5 p-4 transition-all hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-sm sm:p-5 lg:p-3.5">
            <MessageCircleQuestion className="size-8 shrink-0 text-secondary-fg" strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Ask &amp; Answer</p>
              <p className="truncate text-xs text-muted-foreground">Ask questions, get answers from peers and our team</p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Card>
        </Link>

        {/* Practice: exam categories */}
        <section className="space-y-3">
          <SectionLabel>Practice</SectionLabel>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 xl:grid-cols-5">
          {categories
            ?.filter((cat) => !profile?.preferred_category_ids || profile.preferred_category_ids.includes(cat.id))
            .map((cat) => {
            const Icon = categoryIcon(cat);
            return (
              <Link key={cat.id} href={`/app/${cat.slug}`} className="h-full">
                <Card className="tile-card flex aspect-square h-full flex-col items-center justify-center gap-3 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm">
                  <Icon className={`size-8 shrink-0 ${tileAccent(cat.id)}`} strokeWidth={1.5} />
                  <span className="text-sm font-medium leading-snug">{cat.name_en}</span>
                </Card>
              </Link>
            );
          })}
        </div>
        </section>

        {/* Explore: tools */}
        <section className="space-y-3 lg:hidden">
          <SectionLabel>Explore</SectionLabel>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { href: "/app/rooms", label: "Live Contests", icon: Radio },
            { href: "/app/bookmarks", label: "Bookmarks", icon: Bookmark },
            { href: "/app/leaderboard", label: "Leaderboard", icon: Trophy },
            { href: "/app/nepal-map", label: "Nepal Map", icon: Map },
            { href: "/app/study-materials/61eaa61b-c158-4c85-9e18-6c6934017cbd", label: "Gorkhapatra Notes", icon: Newspaper },
          ].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="h-full">
              <Card className="flex aspect-square h-full flex-col items-center justify-center gap-3 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm">
                <Icon className={`size-8 shrink-0 ${tileAccent(href)}`} strokeWidth={1.5} />
                <span className="text-sm font-medium leading-snug">{label}</span>
              </Card>
            </Link>
          ))}
          {dailyQuiz ? (
            <Link href={`/app/play/${dailyQuiz.id}`} className="h-full">
              <Card className="flex aspect-square h-full flex-col items-center justify-center gap-3 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm">
                <HelpCircle className="size-8 shrink-0 text-foreground" strokeWidth={1.5} />
                <span className="text-sm font-medium leading-snug">Daily quiz</span>
              </Card>
            </Link>
          ) : (
            <Card
              className="flex aspect-square h-full flex-col items-center justify-center gap-3 p-3 text-center opacity-50"
              title="No daily quiz has been published yet"
            >
              <HelpCircle className="size-8 shrink-0 text-foreground" strokeWidth={1.5} />
              <span className="text-sm font-medium leading-snug">Daily quiz</span>
            </Card>
          )}
        </div>
        </section>

      </div>

      <div className="order-3 space-y-8 lg:order-1">

        {/* Web only: explore links live in the side column */}
        <Card className="hidden overflow-hidden p-0 lg:block">
          <p className="border-b border-dashed border-border px-5 py-3 font-data text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Explore
          </p>
          {[
            { href: "/app/rooms", label: "Live Contests", icon: Radio },
            { href: "/app/bookmarks", label: "Bookmarks", icon: Bookmark },
            { href: "/app/leaderboard", label: "Leaderboard", icon: Trophy },
            { href: "/app/nepal-map", label: "Nepal Map", icon: Map },
            { href: "/app/study-materials/61eaa61b-c158-4c85-9e18-6c6934017cbd", label: "Gorkhapatra Notes", icon: Newspaper },
            { href: "/app/community", label: "Ask & Answer", icon: MessageCircleQuestion },
            ...(dailyQuiz ? [{ href: `/app/play/${dailyQuiz.id}`, label: "Daily quiz", icon: HelpCircle }] : []),
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 border-b border-border/60 px-5 py-3 text-sm font-medium last:border-b-0 hover:bg-muted/40"
            >
              <Icon className="size-4.5 shrink-0 text-foreground" strokeWidth={1.5} />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </Card>


        {/* This week's top three - visible on every screen size now that
            Rank isn't a persistent mobile nav tab; a student scrolls to
            it on the dashboard instead of it living in the nav bar. */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-dashed border-border px-5 py-3">
            <p className="flex items-center gap-1.5 font-data text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              <Trophy className="size-3.5" /> Top this week
            </p>
            <Link href="/app/leaderboard" className="text-xs font-medium text-secondary-fg hover:underline">
              View all
            </Link>
          </div>
          {leaderboard && leaderboard.rows.length > 0 ? (
            <>
              {leaderboard.rows.slice(0, 3).map((r) => (
                <div key={r.id} className="flex items-center gap-3 border-b border-border/60 px-5 py-3 text-sm last:border-b-0">
                  <span className="w-5 font-data font-semibold text-muted-foreground">{r.rank}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
                  <span className="font-data text-xs text-muted-foreground">{r.xp} XP</span>
                </div>
              ))}
              {leaderboard.me && !leaderboard.rows.slice(0, 3).some((r) => r.id === leaderboard.me!.id) && (
                <div className="flex items-center gap-3 bg-ink/5 px-5 py-3 text-sm">
                  <span className="w-5 font-data font-semibold">{leaderboard.me.rank}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">You</span>
                  <span className="font-data text-xs">{leaderboard.me.xp} XP</span>
                </div>
              )}
            </>
          ) : (
            <p className="px-5 py-6 text-sm text-muted-foreground">No activity yet this week. Finish a set to get on the board.</p>
          )}
        </Card>

        {/* Mistake bank */}
        <Card className="border-flag/40 bg-flag/5 p-5">
          <div className="flex items-center gap-2 border-b border-dashed border-flag/30 pb-2.5">
            <Target className="size-4.5 shrink-0 text-flag-fg" strokeWidth={1.6} />
            <p className="text-sm font-semibold">{t("dashboard.mistakeBank")}</p>
          </div>
          <p className="mt-2.5 text-sm text-muted-foreground">
            {mistakes
              ? mistakes.unmasteredCount > 0
                ? `${mistakes.unmasteredCount} questions you got wrong are waiting`
                : "No unmastered mistakes right now. Nice work"
              : "Loading..."}
          </p>
          <Button
            className="mt-4 w-full"
            disabled={!mistakes?.unmasteredCount || startMistakePractice.isPending}
            onClick={handlePracticeMistakes}
          >
            {startMistakePractice.isPending && <Loader2 className="size-4 animate-spin" />}
            {t("dashboard.practiceMistakes")}
          </Button>
          {mistakePracticeError && <p className="mt-2 text-xs text-wrong-fg">{mistakePracticeError}</p>}
          <Link href="/app/mistakes" className="mt-2 block text-center text-xs text-muted-foreground hover:text-foreground">
            View mistake bank
          </Link>
        </Card>

        {/* Notices, hidden entirely when there's nothing to show,
            rather than a card with just "No notices yet" in it. */}
        {notices && notices.length > 0 && (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>{t("dashboard.notices")}</CardTitle>
              <Link href="/app/notices" className="text-sm font-medium text-secondary-fg">
                {t("common.viewAll")}
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {notices.map((n) => (
                <div key={n.id} className="flex gap-2 border-b border-border pb-3 last:border-0 last:pb-0">
                  <span
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${n.priority === "high" ? "bg-secondary" : "bg-slate"}`}
                  />
                  <div>
                    <p className="text-sm font-medium leading-snug">
                      {language === "ne" ? n.title_ne : n.title_en}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(n.publish_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Upcoming rooms, same treatment: nothing to show, nothing rendered. */}
        {(liveRoom || nextScheduledRoom) && (
          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0 border-b border-dashed border-border pb-3">
              <Radio className="size-4.5 shrink-0 text-secondary-fg" strokeWidth={1.6} />
              <CardTitle>Upcoming rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-sm text-muted-foreground ${language === "ne" ? "lang-ne" : ""}`}>
                {nextScheduledRoom &&
                  `${language === "ne" ? nextScheduledRoom.title_ne : nextScheduledRoom.title_en} · ${formatScheduledTime(nextScheduledRoom.scheduled_at!)} (${formatStartsIn(nextScheduledRoom.scheduled_at!)})`}
              </p>
              <Button asChild variant="outlined" size="sm" className="mt-3">
                <Link href="/app/rooms">
                  View rooms <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    {/* Performance chart */}
    <section className="order-2 min-w-0 space-y-3 lg:col-span-3">
      <SectionLabel>Your progress</SectionLabel>
    <Card>
      <CardHeader className="sr-only">
        <CardTitle>Your progress</CardTitle>
      </CardHeader>
      <CardContent>
        {performance && performance.length >= 2 ? (
          <PerformanceChart data={performance} />
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Complete a few more exams to see your trend here.
          </p>
        )}
      </CardContent>
    </Card>
    </section>
    </div>
    </>
  );
}
