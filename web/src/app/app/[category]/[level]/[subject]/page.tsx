"use client";

import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { use } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/exams/back-link";
import { useT } from "@/lib/i18n/language-context";
import {
  useSetCountsByTopicSlug,
  useSetsForSubject,
  useSubjectBySlugs,
  useTopicsForSubject,
} from "@/lib/queries/taxonomy";
import { findSyllabusChapterBySlug } from "@/lib/pretest-syllabus";
import { CHAPTER_ICONS } from "@/lib/pretest-chapter-icons";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { SetCard } from "@/components/exams/set-card";

// Rotates through the app's existing brand accents instead of a
// fixed color per topic - topics are admin-authored free text,
// there's no stable key to map a specific color to.
const TINTS = ["bg-foreground/5 text-foreground"];

export default function TopicSelectionPage({
  params,
}: {
  params: Promise<{ category: string; level: string; subject: string }>;
}) {
  const { category, level, subject } = use(params);
  const { language } = useT();

  const { data: chain, isLoading: chainLoading, isError: chainError } = useSubjectBySlugs(
    category,
    level,
    subject,
  );
  const { data: setCounts } = useSetCountsByTopicSlug(chain?.subject.id);
  // Matched by the URL's own subject slug, not by parsing the DB
  // subject's name - decouples the static browsing structure entirely
  // from whatever an admin/CSV import names the subject row as.
  const chapter = findSyllabusChapterBySlug(subject);

  // Non-Pretest subjects (e.g. Pretest Full Set) don't have a static
  // syllabus entry - fall back to the subject's real topics/sets from
  // the DB instead of hardcoded structure.
  const { data: topics, isLoading: topicsLoading } = useTopicsForSubject(!chapter ? chain?.subject.id : undefined);
  // A flat category like Pretest Full Set still needs *some* Topic
  // value in a CSV, and people keep typing different placeholders for
  // it ("General", the subject's own name, ...), each one creates a
  // real topic row that would otherwise force an extra click through a
  // single-card picker. Rather than chase each new placeholder name as
  // it shows up, treat any topic whose name is "General" or matches
  // this subject's own name as a placeholder; if every topic under the
  // subject is one of those, there's no real sub-topic structure here
  // and the whole thing is shown flat (all of the subject's sets
  // together, regardless of which placeholder each landed under).
  // A single REAL topic (e.g. an admin deliberately organizing a
  // subject under one named folder like "First Paper") is not a
  // placeholder and must still show as a normal drill-in card, not get
  // flattened - only an actual placeholder name collapses the subject.
  const subjectNameLower = chain?.subject.name_en.trim().toLowerCase();
  const isPlaceholderTopic = (name: string) => {
    const n = name.trim().toLowerCase();
    return n === "general" || (!!subjectNameLower && n === subjectNameLower);
  };
  const isFlatSubject = !!topics && topics.length > 0 && topics.every((t) => isPlaceholderTopic(t.name_en));
  const { data: flatSets } = useSetsForSubject(
    !chapter && isFlatSubject ? chain?.subject.id : undefined,
  );

  return (
    <div className="space-y-5">
      <div>
        <BackLink fallbackHref={`/app/${category}/${level}`} />
        {chain && (
          <>
            <p className="truncate text-xs uppercase tracking-wide text-muted-foreground">
              {chain.category.name_en} &gt; {chain.level.name_en} &gt; {chain.subject.name_en}
            </p>
            <h1 className="font-headline text-2xl font-semibold sm:text-3xl">
              {language === "ne" ? chain.subject.name_ne : chain.subject.name_en}
            </h1>
          </>
        )}
      </div>

      {(chainLoading || (!chapter && topicsLoading)) && <CardGridSkeleton />}

      {chainError && (
        <Card className="p-5 text-sm text-muted-foreground">
          No content published yet for this category/level/subject.
        </Card>
      )}

      {chain && !chapter && isFlatSubject && (
        <>
          {flatSets && flatSets.length === 0 && (
            <Card className="p-5 text-sm text-muted-foreground">No sets published yet.</Card>
          )}
          <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {flatSets?.map((set) => <SetCard key={set.id} set={set} />)}
          </div>
        </>
      )}

      {chain && !chapter && topics && topics.length > 0 && !isFlatSubject && (
        <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {topics.map((t, i) => (
            <Link key={t.id} href={`/app/${category}/${level}/${subject}/${t.slug}`}>
              <Card className="tile-card group flex h-full flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-secondary/30 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TINTS[i % TINTS.length]}`}>
                    <BookOpen className="size-5" />
                  </span>
                  {t.setCount === 0 && !t.hasDocuments && <Badge variant="outline" className="shrink-0 text-[10px]">Coming soon</Badge>}
                </div>
                <div className="flex-1">
                  <h3 className="lang-ne line-clamp-3 font-headline text-base font-bold sm:text-lg">{t.name_ne}</h3>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{t.name_en}</p>
                </div>
                {t.setCount > 0 && (
                  <p className="flex items-center gap-1 text-xs font-medium text-secondary-fg">
                    {t.setCount} set{t.setCount === 1 ? "" : "s"}
                    <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </p>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}

      {chapter && (
        <>
          {/* Full untruncated document wording for every sub-topic in this
              chapter lives on the static syllabus page - the cards below
              stay short/square and link there for the exact full text. */}
          <Link
            href="/app/sangathit-sanstha-pretest/pretest/syllabus"
            className="lang-ne inline-block text-sm font-medium text-secondary-fg hover:underline"
          >
            यस अध्यायको पूर्ण पाठ्यक्रम हेर्नुहोस् →
          </Link>

          <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {chapter.topics.map((t, i) => {
              const count = setCounts?.get(t.slug) ?? 0;
              const { icon: Icon, tint } = CHAPTER_ICONS[chapter.slug] ?? CHAPTER_ICONS["geography-population-environment"];
              return (
                <Link key={i} href={`/app/${category}/${level}/${subject}/${t.slug}`}>
                  {/* Real syllabus text, not a UI label, Nepali stays
                      primary/large regardless of the site's EN/NE toggle. */}
                  <Card className="tile-card flex aspect-square h-full flex-col items-center justify-center gap-1.5 p-3 text-center transition-all hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex w-full items-start justify-between gap-2">
                      <span className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${tint}`}>
                        <Icon className="size-4" />
                      </span>
                      {count === 0 && <Badge variant="outline" className="shrink-0 text-[10px]">Coming soon</Badge>}
                    </div>
                    <h3 className="lang-ne line-clamp-2 font-headline text-sm font-semibold sm:text-base">{t.ne}</h3>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{t.en}</p>
                    {count > 0 && (
                      <p className="text-xs text-muted-foreground">{count} set{count === 1 ? "" : "s"}</p>
                    )}
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
