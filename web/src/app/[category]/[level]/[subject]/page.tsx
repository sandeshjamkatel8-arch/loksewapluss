import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/brand-mark";
import { AdSenseTag } from "@/components/public/adsense-tag";

type Params = { category: string; level: string; subject: string };

async function getSubject(params: Params) {
  const supabase = createPublicClient();

  const { data: category } = await supabase
    .from("categories")
    .select("id, name_en, name_ne, slug")
    .eq("slug", params.category)
    .single();
  if (!category) return null;

  const { data: level } = await supabase
    .from("levels")
    .select("id, name_en, name_ne, slug")
    .eq("category_id", category.id)
    .eq("slug", params.level)
    .single();
  if (!level) return null;

  const { data: subject } = await supabase
    .from("subjects")
    .select("id, name_en, name_ne, slug")
    .eq("level_id", level.id)
    .eq("slug", params.subject)
    .single();
  if (!subject) return null;

  const { data: sets } = await supabase
    .from("question_sets")
    .select("id, title_en, title_ne, slug, topic_id, topics(name_en, sort_order), set_questions(count)")
    .eq("subject_id", subject.id)
    .eq("status", "published");

  const firstSetId = sets?.[0]?.id;
  type SampleQuestion = {
    id: string;
    question_en: string;
    question_ne: string;
    type: string;
    question_options_public: { id: string; label: string; text_en: string; text_ne: string }[];
  };
  let sampleQuestions: SampleQuestion[] = [];

  if (firstSetId) {
    const { data: setQuestions } = await supabase
      .from("set_questions")
      .select("questions(id, question_en, question_ne, type)")
      .eq("set_id", firstSetId)
      .order("sort_order")
      .limit(3);

    const questions = (setQuestions ?? [])
      .map((sq) => sq.questions as unknown as Omit<SampleQuestion, "question_options_public"> | null)
      .filter((q): q is Omit<SampleQuestion, "question_options_public"> => q !== null);

    const questionIds = questions.map((q) => q.id);
    const { data: options } = questionIds.length
      ? await supabase
          .from("question_options_public")
          .select("id, question_id, label, text_en, text_ne")
          .in("question_id", questionIds)
          .order("sort_order")
      : { data: [] as { id: string; question_id: string; label: string; text_en: string; text_ne: string }[] };

    sampleQuestions = questions.map((q) => ({
      ...q,
      question_options_public: (options ?? []).filter((o) => o.question_id === q.id),
    }));
  }

  return { category, level, subject, sets: sets ?? [], sampleQuestions };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const data = await getSubject(await params);
  if (!data) return {};
  const { category, level, subject } = data;
  const title = `${subject.name_en} ${level.name_en} Practice Questions - ${category.name_en}`;
  const description = `Free ${subject.name_en} practice questions for the ${level.name_en} (${category.name_en}) Loksewa exam, in Nepali and English. Take the full timed mock test free.`;
  return {
    title,
    description,
    alternates: { canonical: `/${category.slug}/${level.slug}/${subject.slug}` },
    openGraph: { title: `${title} | Loksewa Plus`, description },
  };
}

export const revalidate = 3600;

// Pages are built on first visit, then served from cache and refreshed hourly.
export function generateStaticParams() {
  return [];
}

export default async function SubjectPage({ params }: { params: Promise<Params> }) {
  const data = await getSubject(await params);
  if (!data) notFound();
  const { category, level, subject, sets, sampleQuestions } = data;

  const totalQuestions = sets.reduce((sum, s) => sum + (s.set_questions?.[0]?.count ?? 0), 0);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Categories", item: "https://www.loksewaplus.com/categories" },
      { "@type": "ListItem", position: 2, name: category.name_en, item: `https://www.loksewaplus.com/${category.slug}` },
      { "@type": "ListItem", position: 3, name: level.name_en },
      { "@type": "ListItem", position: 4, name: subject.name_en },
    ],
  };

  return (
    <div className="min-h-screen bg-paper text-ink" data-theme="light">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <AdSenseTag />
      <header className="border-b border-border bg-paper/90 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-headline text-lg font-semibold">Loksewa Plus</span>
          </Link>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/categories" className="hover:text-ink">Categories</Link>
          <span>/</span>
          <Link href={`/${category.slug}`} className="hover:text-ink">{category.name_en}</Link>
          <span>/</span>
          <span>{level.name_en}</span>
          <span>/</span>
          <span className="text-ink">{subject.name_en}</span>
        </nav>

        <h1 className="mt-3 font-headline text-3xl font-semibold sm:text-4xl">
          {subject.name_en} Practice Questions for {level.name_en}
        </h1>
        <p className="mt-3 text-lg text-slate">
          {totalQuestions > 0
            ? `${totalQuestions}+ reviewed ${subject.name_en} questions for the ${category.name_en}, ${level.name_en} exam, available in Nepali and English.`
            : `Practice questions for ${subject.name_en} (${level.name_en}, ${category.name_en}) are being added.`}
        </p>

        {sampleQuestions.length > 0 && (
          <div className="mt-8 space-y-4">
            <h2 className="font-headline text-xl font-semibold">Sample questions</h2>
            {sampleQuestions.map((q, i) => (
              <Card key={q.id} className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Question {i + 1}</p>
                <p className="mt-1.5 font-medium">{q.question_en}</p>
                {q.question_ne && <p className="mt-1 text-sm text-slate">{q.question_ne}</p>}
                {q.question_options_public?.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {q.question_options_public.map((opt) => (
                      <li key={opt.id} className="flex items-center gap-2 text-sm text-slate">
                        <Circle className="size-3.5 shrink-0" />
                        {opt.text_en}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        )}

        <Card className="mt-8 bg-ink p-7 text-center text-paper">
          <CheckCircle2 className="mx-auto size-8 text-secondary-fg" />
          <h2 className="mt-3 font-headline text-xl font-semibold">See the answers and take the full test</h2>
          <p className="mt-1.5 text-sm text-paper/70">
            Sign up free for {sets.length} full {subject.name_en} set{sets.length === 1 ? "" : "s"}, timed scoring,
            and a mistake bank that tracks exactly what to review.
          </p>
          <Button asChild variant="inverted" size="lg" className="mt-5">
            <Link href="/signup">Create your free account</Link>
          </Button>
        </Card>

        {sets.length > 0 && (
          <div className="mt-8">
            <h2 className="font-headline text-lg font-semibold">Available sets</h2>
            <div className="mt-3 space-y-2">
              {sets.map((s) => (
                <Card key={s.id} className="flex items-center justify-between p-4">
                  <div>
                    <span className="font-medium">{s.title_en}</span>
                    {s.topics?.name_en && (
                      <span className="ml-2 text-xs text-muted-foreground">{s.topics.name_en}</span>
                    )}
                  </div>
                  <Badge variant="outline">{s.set_questions?.[0]?.count ?? 0} questions</Badge>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
