import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { AdSenseTag } from "@/components/public/adsense-tag";

export const metadata: Metadata = {
  title: "Loksewa Exam Categories - Free Practice Questions",
  description:
    "Browse every Loksewa exam category and subject with real practice questions, Kharidar, Nayab Subba, and more, in Nepali and English.",
  alternates: { canonical: "/categories" },
};

export const revalidate = 3600;

const FAQS = [
  {
    q: "What is the Loksewa exam?",
    a: "Loksewa is the Public Service Commission (Lok Sewa Aayog) exam for civil service positions in Nepal, covering roles like Kharidar, Nayab Subba, and others across different levels and services.",
  },
  {
    q: "Is Loksewa Plus free to use?",
    a: "Yes. Creating an account, practicing questions, tracking your mistakes, and using the leaderboard are all free.",
  },
  {
    q: "Can I practice in both Nepali and English?",
    a: "Yes. Every question is written in both languages, and you can switch between them at any point while answering.",
  },
  {
    q: "How is Loksewa Plus different from Facebook groups or PDF guides?",
    a: "Every question is reviewed before it's published, with full Nepali/English parity checked. Your wrong answers automatically build a personal mistake bank you can re-practice, instead of scattered screenshots and unreliable answer keys.",
  },
  {
    q: "What subjects and categories are covered?",
    a: "Coverage is organized by category and subject the same way the Public Service Commission structures its exams. New subjects are added regularly; see the categories above for what's live right now.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default async function ExamsIndexPage() {
  const supabase = createPublicClient();

  // categories_with_content/levels_with_content/subjects_with_content,
  // not the raw tables - a branch with no published questions
  // underneath would otherwise show up with nothing to actually
  // practice. Views can't be embedded via a single PostgREST nested
  // select the way real FK-linked tables can, so this assembles the
  // tree with three flat queries instead.
  const { data: rawCategories } = await supabase
    .from("categories_with_content")
    .select("id, name_en, name_ne, slug, description_en")
    .order("sort_order");

  const categoryIds = (rawCategories ?? []).map((c) => c.id);
  const { data: rawLevels } = categoryIds.length
    ? await supabase
        .from("levels_with_content")
        .select("id, name_en, name_ne, slug, category_id")
        .in("category_id", categoryIds)
        .order("sort_order")
    : { data: [] as { id: string; name_en: string; name_ne: string; slug: string; category_id: string }[] };

  const levelIds = (rawLevels ?? []).map((l) => l.id);
  const { data: rawSubjects } = levelIds.length
    ? await supabase
        .from("subjects_with_content")
        .select("id, name_en, name_ne, slug, level_id")
        .in("level_id", levelIds)
        .order("sort_order")
    : { data: [] as { id: string; name_en: string; name_ne: string; slug: string; level_id: string }[] };

  // Flattened on purpose - see the comment on the category page for
  // why "Level" never shows as a step or heading anywhere in the app.
  const categories = (rawCategories ?? []).map((cat) => {
    const catLevelIds = new Set((rawLevels ?? []).filter((l) => l.category_id === cat.id).map((l) => l.id));
    const levelSlugById = new Map((rawLevels ?? []).map((l) => [l.id, l.slug]));
    return {
      ...cat,
      subjects: (rawSubjects ?? [])
        .filter((s) => catLevelIds.has(s.level_id))
        .map((s) => ({ ...s, levelSlug: levelSlugById.get(s.level_id) ?? "" })),
    };
  });

  return (
    <div className="min-h-screen bg-paper text-ink" data-theme="light">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <AdSenseTag />
      <header className="border-b border-border bg-paper/90 px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-headline text-lg font-semibold">Loksewa Plus</span>
          </Link>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="font-headline text-3xl font-semibold sm:text-4xl">Loksewa Exam Categories</h1>
        <p className="mt-3 max-w-2xl text-lg text-slate">
          Real, reviewed practice questions organized the way the Public Service Commission actually structures
          exams, by category and subject, in both Nepali and English.
        </p>

        <div className="mt-10 space-y-8">
          {categories?.map((cat) => (
            <Card key={cat.id} className="p-6">
              <h2 className="font-headline text-xl font-semibold">{cat.name_en}</h2>
              {cat.name_ne && cat.name_ne !== cat.name_en && <p className="text-sm text-slate">{cat.name_ne}</p>}
              {cat.description_en && <p className="mt-2 text-sm text-slate">{cat.description_en}</p>}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {cat.subjects.map((subject) => (
                  <Link
                    key={subject.id}
                    href={`/${cat.slug}/${subject.levelSlug}/${subject.slug}`}
                    className="flex items-center justify-between rounded-lg border border-border p-4 text-sm font-medium text-secondary-fg hover:underline"
                  >
                    {subject.name_en} practice questions
                    <ArrowRight className="size-3.5 shrink-0" />
                  </Link>
                ))}
                {cat.subjects.length === 0 && (
                  <p className="text-sm text-muted-foreground">More subjects coming soon.</p>
                )}
              </div>
            </Card>
          ))}
          {(!categories || categories.length === 0) && (
            <p className="text-sm text-muted-foreground">Exam categories are being added. Check back soon.</p>
          )}
        </div>

        <div className="mt-14">
          <h2 className="font-headline text-2xl font-semibold">Frequently asked questions</h2>
          <div className="mt-6 space-y-5">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold">{f.q}</h3>
                <p className="mt-1 text-sm text-slate">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        <Card className="mt-12 bg-ink p-8 text-center text-paper">
          <h2 className="font-headline text-2xl font-semibold">Want the full mock test experience?</h2>
          <p className="mt-2 text-paper/70">
            Create a free account for timed sets, a personal mistake bank, a typing test, Ask &amp; Answer and leaderboards.
          </p>
          <Button asChild variant="inverted" size="lg" className="mt-5">
            <Link href="/signup">Create your free account</Link>
          </Button>
        </Card>
      </main>
    </div>
  );
}
