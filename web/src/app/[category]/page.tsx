import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { AdSenseTag } from "@/components/public/adsense-tag";

type Params = { category: string };

async function getCategory(slug: string) {
  const supabase = createPublicClient();
  const { data: category } = await supabase
    .from("categories")
    .select("id, name_en, name_ne, slug, description_en")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();
  if (!category) return null;

  // levels_with_content/subjects_with_content: an empty branch would
  // otherwise list a level with nothing published under it. Views
  // can't be embedded in one nested select, so this is two flat
  // queries assembled together.
  const { data: rawLevels } = await supabase
    .from("levels_with_content")
    .select("id, name_en, name_ne, slug")
    .eq("category_id", category.id)
    .order("sort_order");

  const levelIds = (rawLevels ?? []).map((l) => l.id);
  const { data: rawSubjects } = levelIds.length
    ? await supabase
        .from("subjects_with_content")
        .select("id, name_en, name_ne, slug, level_id")
        .in("level_id", levelIds)
        .order("sort_order")
    : { data: [] as { id: string; name_en: string; name_ne: string; slug: string; level_id: string }[] };

  // Flattened on purpose - Category > Level > Subject is still the
  // real schema underneath, but a category only ever has one hidden
  // "General" level, so students should just see Category > Subject,
  // never a "Level" step or heading at all.
  const subjects = (rawSubjects ?? []).map((s) => ({
    ...s,
    levelSlug: (rawLevels ?? []).find((l) => l.id === s.level_id)?.slug ?? "",
  }));

  return { category, subjects };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { category: slug } = await params;
  const data = await getCategory(slug);
  if (!data) return {};
  const title = `${data.category.name_en} Loksewa Practice Questions & Mock Test`;
  const description = `Free ${data.category.name_en} Loksewa exam practice questions, organized by subject, in Nepali and English.`;
  return {
    title,
    description,
    alternates: { canonical: `/${data.category.slug}` },
    openGraph: { title: `${title} | Loksewa Plus`, description },
  };
}

export const revalidate = 3600;

// Pages are built on first visit, then served from cache and refreshed hourly.
export function generateStaticParams() {
  return [];
}

export default async function CategoryPage({ params }: { params: Promise<Params> }) {
  const { category: slug } = await params;
  const data = await getCategory(slug);
  if (!data) notFound();
  const { category, subjects } = data;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Categories", item: "https://www.loksewaplus.com/categories" },
      { "@type": "ListItem", position: 2, name: category.name_en },
    ],
  };

  return (
    <div className="min-h-screen bg-paper text-ink" data-theme="light">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <AdSenseTag />
      <header className="border-b border-border bg-paper/90 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-headline text-lg font-semibold">Loksewa Plus</span>
          </Link>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <nav className="text-sm text-muted-foreground">
          <Link href="/categories" className="hover:text-ink">Categories</Link> / <span className="text-ink">{category.name_en}</span>
        </nav>
        <h1 className="mt-3 font-headline text-3xl font-semibold sm:text-4xl">{category.name_en} Practice Questions</h1>
        {category.name_ne && category.name_ne !== category.name_en && (
          <p className="mt-1 text-lg text-slate">{category.name_ne}</p>
        )}
        {category.description_en && <p className="mt-3 max-w-2xl text-slate">{category.description_en}</p>}

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {subjects.map((subject) => (
            <Link key={subject.id} href={`/${category.slug}/${subject.levelSlug}/${subject.slug}`}>
              <Card className="flex items-center justify-between p-5 text-sm font-medium text-secondary-fg transition-colors hover:border-ink/30">
                {subject.name_en} practice questions
                <ArrowRight className="size-3.5 shrink-0" />
              </Card>
            </Link>
          ))}
          {subjects.length === 0 && <p className="text-sm text-muted-foreground">Subjects are being added. Check back soon.</p>}
        </div>

        <Card className="mt-10 bg-ink p-7 text-center text-paper">
          <h2 className="font-headline text-xl font-semibold">Ready for the full mock test?</h2>
          <Button asChild variant="inverted" size="lg" className="mt-5">
            <Link href="/signup">Create your free account</Link>
          </Button>
        </Card>
      </main>
    </div>
  );
}
