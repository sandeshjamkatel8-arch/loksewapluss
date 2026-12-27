"use client";

import Link from "next/link";
import { ChevronRight, Landmark, FileLock2, GraduationCap, Library, Shield, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/language-context";
import { useCategories } from "@/lib/queries/taxonomy";

const icons: Record<string, typeof Shield> = {
  shield: Shield,
  "grad-cap": GraduationCap,
  bank: Landmark,
  "file-lock": FileLock2,
};

export default function ExamsPage() {
  const { t, language } = useT();
  const { data: categories, isLoading, isError } = useCategories();

  return (
    <div className="mx-auto max-w-5xl space-y-5 pt-4 sm:pt-6">
      <div>
        <h1 className="font-headline text-2xl font-semibold sm:text-3xl">
          {language === "ne" ? "अन्वेषण" : "Explore"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {language === "ne"
            ? "तयारी सुरु गर्न श्रेणी छान्नुहोस्। सबै सामग्री हाम्रो टिमद्वारा समीक्षा गरिएको छ।"
            : "Select a category to begin your preparation. All materials are reviewed by our team."}
        </p>
      </div>

      <Link href="/app/study-materials">
        <Card className="tile-card flex items-center gap-4 border-dashed p-4 transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm sm:p-5">
          <Library className="size-7 shrink-0 text-secondary-fg" strokeWidth={1.5} />
          <div className="min-w-0 flex-1">
            <h3 className="font-headline text-base font-semibold leading-snug sm:text-lg">
              {language === "ne" ? "अध्ययन सामग्री" : "Study Materials"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {language === "ne" ? "नोट्स र सन्दर्भ सामग्री" : "Notes and reference reading, outside the question bank"}
            </p>
          </div>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Card>
      </Link>

      {isLoading && (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading categories...
        </div>
      )}

      {isError && (
        <Card className="border-wrong/30 bg-wrong/5 p-5 text-sm text-wrong-fg">
          Couldn&apos;t load exam categories. Please try again.
        </Card>
      )}

      {categories && categories.length === 0 && (
        <Card className="p-5 text-sm text-muted-foreground">No categories published yet.</Card>
      )}

      <div className="stagger grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {categories?.map((cat) => {
          const Icon = icons[cat.icon ?? ""] ?? Shield;
          return (
            <Link key={cat.id} href={`/app/${cat.slug}`}>
              <Card className="tile-card flex items-center gap-4 p-4 transition-all hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm sm:p-5">
                <Icon className="size-7 shrink-0 text-foreground" strokeWidth={1.5} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-headline text-base font-semibold leading-snug sm:text-lg">{cat.name_en}</h3>
                  <p className="lang-ne text-sm text-muted-foreground">{cat.name_ne}</p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
