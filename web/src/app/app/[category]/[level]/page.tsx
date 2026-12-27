"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronRight, ListTree } from "lucide-react";
import { use, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/exams/back-link";
import { useT } from "@/lib/i18n/language-context";
import {
  useLevelBySlugs,
  useSetCountsBySubjectForLevel,
  useSubjectsForLevel,
} from "@/lib/queries/taxonomy";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { PRETEST_SYLLABUS } from "@/lib/pretest-syllabus";
import { CHAPTER_ICONS } from "@/lib/pretest-chapter-icons";

const IS_PRETEST = (category: string, level: string) => category === "sangathit-sanstha-pretest" && level === "pretest";

// Rotates through the app's existing brand accents instead of a
// fixed color per subject - subjects are admin-authored free text,
// there's no stable key to map a specific color to.
const TINTS = ["bg-foreground/5 text-foreground"];

export default function SubjectSelectionPage({
  params,
}: {
  params: Promise<{ category: string; level: string }>;
}) {
  const { category, level } = use(params);
  const { language } = useT();
  const router = useRouter();

  const { data: chain, isLoading: chainLoading, isError: chainError } = useLevelBySlugs(category, level);
  const { data: subjects, isLoading: subjectsLoading } = useSubjectsForLevel(chain?.level.id);
  const { data: subjectSetCounts } = useSetCountsBySubjectForLevel(chain?.level.id);

  // Flat categories (e.g. Pretest Full Set) have exactly one subject,
  // skip straight past this picker, same as the level picker already
  // does for categories with only one level.
  useEffect(() => {
    if (!IS_PRETEST(category, level) && subjects && subjects.length === 1) {
      router.replace(`/app/${category}/${level}/${subjects[0].slug}`);
    }
  }, [subjects, category, level, router]);

  // Redirect is near-instant, a spinner here would just flash.
  if (!IS_PRETEST(category, level) && subjects && subjects.length === 1) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div>
        <BackLink fallbackHref={`/app/${category}`} />
        {chain && (
          <>
            <p className="truncate text-xs uppercase tracking-wide text-muted-foreground">
              {chain.category.name_en} &gt; {chain.level.name_en}
            </p>
            <h1 className="font-headline text-2xl font-semibold sm:text-3xl">
              {language === "ne" ? chain.level.name_ne : chain.level.name_en}
            </h1>
          </>
        )}
      </div>

      {IS_PRETEST(category, level) && (
        <Link
          href={`/app/${category}/${level}/syllabus`}
          className="lang-ne flex items-center gap-2 rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm font-medium text-secondary-fg hover:bg-secondary/10"
        >
          <ListTree className="size-4 shrink-0" /> पूर्ण पाठ्यक्रम हेर्नुहोस्, सबै अध्याय र उपविषय एकैचोटि
        </Link>
      )}

      {chainError && (
        <Card className="p-5 text-sm text-muted-foreground">This level doesn&apos;t exist.</Card>
      )}

      {IS_PRETEST(category, level) ? (
        // All 10 chapters, always, in order, not dependent on the
        // subjects table being complete/correctly named/sorted. See
        // lib/pretest-syllabus.ts for why.
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {PRETEST_SYLLABUS.map((chapter) => {
            const { icon: Icon, tint } = CHAPTER_ICONS[chapter.slug] ?? CHAPTER_ICONS["geography-population-environment"];
            return (
              <Link key={chapter.slug} href={`/app/${category}/${level}/${chapter.slug}`}>
                <Card className="tile-card flex aspect-square h-full flex-col items-center justify-center gap-3 p-4 text-center transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl ${tint}`}>
                    <Icon className="size-7" />
                  </span>
                  <h3 className="lang-ne font-headline line-clamp-3 text-sm font-semibold sm:text-base">
                    {chapter.numberNe}. {chapter.titleNe}
                  </h3>
                  <p className="text-xs text-muted-foreground">{chapter.marksNe}</p>
                </Card>
              </Link>
            );
          })}
        </div>
      ) : (
        <>
          {(chainLoading || subjectsLoading) && <CardGridSkeleton count={3} />}

          {chain && subjects && subjects.length === 0 && (
            <Card className="p-5 text-sm text-muted-foreground">No subjects published yet for this level.</Card>
          )}

          <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {subjects?.map((subject, i) => {
              const count = subjectSetCounts?.get(subject.id) ?? 0;
              return (
                <Link key={subject.id} href={`/app/${category}/${level}/${subject.slug}`}>
                  <Card className="tile-card group flex h-full flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-secondary/30 hover:shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TINTS[i % TINTS.length]}`}>
                        <BookOpen className="size-5" />
                      </span>
                      {count === 0 && <Badge variant="outline" className="shrink-0 text-[10px]">Coming soon</Badge>}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-headline line-clamp-2 text-lg font-extrabold sm:text-xl">
                        {subject.name_en}
                      </h3>
                      <p className="lang-ne line-clamp-1 text-sm text-muted-foreground">{subject.name_ne}</p>
                    </div>
                    {count > 0 && (
                      <p className="flex items-center gap-1 text-xs font-medium text-secondary-fg">
                        {count} set{count === 1 ? "" : "s"}
                        <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </p>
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
