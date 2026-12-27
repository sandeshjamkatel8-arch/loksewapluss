"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Layers } from "lucide-react";
import { use, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { BackLink } from "@/components/exams/back-link";
import { useT } from "@/lib/i18n/language-context";
import { useCategoryBySlug, useLevelsForCategory } from "@/lib/queries/taxonomy";

// Rotates through the app's existing brand accents instead of a
// fixed color per level - levels are admin-authored free text,
// there's no stable key to map a specific color to.
const TINTS = ["bg-foreground/5 text-foreground"];

export default function LevelSelectionPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  const { language } = useT();
  const router = useRouter();

  const { data: cat, isLoading: catLoading, isError: catError } = useCategoryBySlug(category);
  const { data: levels, isLoading: levelsLoading } = useLevelsForCategory(cat?.id);

  // A category only ever has one hidden "General" level in practice
  // (see the CSV importer / New Question form), skip straight past
  // this screen instead of making it a real pick-a-level step. Only
  // falls through to the picker below for legacy categories that
  // genuinely still have more than one.
  useEffect(() => {
    if (levels && levels.length === 1) {
      router.replace(`/app/${category}/${levels[0].slug}`);
    }
  }, [levels, category, router]);

  // Redirect is near-instant, a spinner here would just flash.
  if (levels && levels.length === 1) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div>
        <BackLink fallbackHref="/app/categories" />
        {cat && (
          <h1 className="font-headline text-2xl font-semibold sm:text-3xl">
            {language === "ne" ? cat.name_ne : cat.name_en}
          </h1>
        )}
      </div>

      {catError && (
        <Card className="p-5 text-sm text-muted-foreground">This category doesn&apos;t exist.</Card>
      )}

      {cat && levels && levels.length === 0 && (
        <Card className="p-5 text-sm text-muted-foreground">No levels published yet for this category.</Card>
      )}

      <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {levels?.map((level, i) => (
          <Link key={level.id} href={`/app/${category}/${level.slug}`}>
            <Card className="tile-card group flex h-full flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-secondary/30 hover:shadow-md">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TINTS[i % TINTS.length]}`}>
                <Layers className="size-5" />
              </span>
              <div className="flex-1">
                <h3 className="lang-ne font-headline line-clamp-3 text-xl font-semibold">
                  {level.name_ne}
                </h3>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {level.name_en}
                </p>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-secondary-fg">
                Browse subjects
                <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
