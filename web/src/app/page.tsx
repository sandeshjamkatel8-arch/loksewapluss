import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Building2,
  ClipboardList,
  FileLock2,
  GraduationCap,
  Landmark,
  Keyboard,
  Laptop2,
  Newspaper,
  Scale,
  Shield,
  Sprout,
  Trophy,
  MessageCircleQuestion,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPublicClient } from "@/lib/supabase/public";
import { Reveal } from "@/components/landing/reveal";
import { AnimatedCounter } from "@/components/landing/animated-counter";
import { PlayStoreButton } from "@/components/landing/play-store-button";
import { BrandMark } from "@/components/brand-mark";
import { AdSenseTag } from "@/components/public/adsense-tag";

const features = [
  {
    icon: BookOpenCheck,
    title: "Reviewed question bank",
    desc: "Every question is published only after bilingual review, with full Nepali and English parity.",
  },
  {
    icon: Trophy,
    title: "Practice that adapts",
    desc: "Your mistake bank turns every wrong answer into a targeted practice set.",
  },
  {
    icon: Keyboard,
    title: "Typing test with marks",
    desc: "Nepali and English typing practice scored with the Kharidar marks slab.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Ask & Answer",
    desc: "Ask anything about exams or the syllabus. Aspirants and our team answer, inside the app.",
  },
];

const CATEGORY_ICONS: Record<string, typeof Shield> = {
  shield: Shield,
  "grad-cap": GraduationCap,
  bank: Landmark,
  "file-lock": FileLock2,
};

// Most categories have no `icon` column set yet, so fall back to a
// slug match before defaulting to the generic Shield - without this
// every category row renders the same icon, which made an 8-row list
// look like one row repeated.
const SLUG_ICONS: Record<string, typeof Shield> = {
  "llb-entrance-prep": Scale,
  "current-affairs": Newspaper,
  loksewa: Landmark,
  "sangathit-sanstha-pretest": Building2,
  bca: Laptop2,
  "agriculture-and-veterinary-special-gk": Sprout,
  "pretest-full-set": ClipboardList,
  "gorkhapatra-mcq-2083": FileLock2,
};

function iconForCategory(cat: { icon: string | null; slug: string }) {
  return CATEGORY_ICONS[cat.icon ?? ""] ?? SLUG_ICONS[cat.slug] ?? Shield;
}

// Rotating accent so the category list (and anywhere else that needs
// a per-row chip color) doesn't read as one flat monochrome column.
const ROW_ACCENTS = [
  "bg-secondary/10 text-secondary-fg",
  "bg-flag/15 text-flag-fg",
  "bg-wrong/10 text-wrong-fg",
  "bg-correct/10 text-correct-fg",
];

const structuredData = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "Loksewa Plus",
  url: "https://www.loksewaplus.com",
  description:
    "Bilingual Loksewa exam preparation platform with a reviewed question bank, an official syllabus library, a typing test with Kharidar marks, and a community to ask and answer.",
  sameAs: [],
};

export const revalidate = 3600;

export default async function LandingPage() {
  const supabase = createPublicClient();
  const [{ data: stats }, { data: categories }] = await Promise.all([
    supabase.rpc("get_public_stats").maybeSingle(),
    supabase
      .from("categories")
      .select("id, name_en, name_ne, slug, description_en, icon, code")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  return (
    <div className="min-h-screen overflow-x-clip bg-paper text-ink" data-theme="light">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <AdSenseTag />
      <header className="sticky top-0 z-30 border-b border-border bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-6 sm:pb-4 sm:pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <BrandMark />
            <span className="truncate font-headline text-base font-semibold sm:text-lg">लोकसेवा Plus</span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            <Link href="#features" className="text-slate hover:text-ink">Features</Link>
            <Link href="#categories" className="text-slate hover:text-ink">Exams</Link>
            <Link href="/syllabus" className="text-slate hover:text-ink">Syllabus</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button asChild variant="ghost" size="sm" className="px-2.5 sm:px-4">
              <Link href="/signin">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="px-3 sm:px-4">
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>
      <main>

      {/* Hero: a plain, warm introduction - headline, a human sentence,
          two calls to action. No fake registration numbers, no ledger
          strip, nothing dressed up to look like a form - just what
          the site is and what to do next. */}
      <section className="relative overflow-hidden bg-gradient-to-b from-secondary/10 via-paper to-paper">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <h1 className="max-w-3xl font-headline text-[2.25rem] font-semibold leading-[1.1] sm:text-6xl md:text-[4rem]">
            Prepare for Loksewa in <span className="text-secondary-fg">नेपाली</span> and English.
          </h1>
          <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-slate sm:text-lg">
            A trustworthy, reviewed question bank, the official syllabus, a typing test and practice that
            adapts to your mistakes: everything the guide books and Facebook groups never gave you.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/signup">
                Start preparing free <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outlined" size="lg" className="w-full sm:w-auto">
              <Link href="/categories">Browse exam categories</Link>
            </Button>
            <PlayStoreButton size="lg" className="sm:ml-1" />
          </div>

          <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { value: stats?.total_questions ?? 0, suffix: "+", label: "Questions", delay: 150, bar: "bg-secondary" },
              { value: stats?.total_users ?? 0, suffix: "", label: "Aspirants", delay: 350, bar: "bg-flag" },
              { value: stats?.total_categories ?? 0, suffix: "", label: "Categories", delay: 550, bar: "bg-correct" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-border bg-surface px-5 py-4 shadow-sm">
                <p className={`mb-2 h-1 w-8 rounded-full ${s.bar}`} aria-hidden />
                <p className="text-2xl font-bold tabular-nums sm:text-3xl">
                  <AnimatedCounter value={s.value} suffix={s.suffix} delay={s.delay} />
                </p>
                <p className="mt-0.5 text-sm text-slate">{s.label}</p>
              </div>
            ))}
            <div className="rounded-xl border border-border bg-surface px-5 py-4 shadow-sm">
              <p className="mb-2 h-1 w-8 rounded-full bg-wrong" aria-hidden />
              <p className="text-2xl font-bold tabular-nums sm:text-3xl">24/7</p>
              <p className="mt-0.5 text-sm text-slate">Access</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-border bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <h2 className="font-headline text-3xl font-semibold">Built for the exam hall, not trivia night</h2>
          </Reveal>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, desc }, i) => (
              <Reveal key={title} delayMs={i * 80}>
                <div className="flex items-start gap-4 rounded-xl border border-border bg-paper p-5">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${ROW_ACCENTS[i % ROW_ACCENTS.length]}`}>
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-headline text-lg font-semibold">{title}</h3>
                    <p className="mt-1.5 text-sm text-slate sm:text-base">{desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <Reveal>
          <h2 className="font-headline text-3xl font-semibold">Choose your exam</h2>
          <p className="mt-2 max-w-md text-sm text-slate">
            Every category is reviewed by our team before it reaches you.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {categories?.map((cat, i) => {
            const Icon = iconForCategory(cat);
            return (
              <Reveal key={cat.id} delayMs={i * 60}>
                <Link
                  href={`/${cat.slug}`}
                  className="group flex h-full items-center gap-4 rounded-xl border border-border bg-surface p-5 transition-colors hover:border-ink/25"
                >
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${ROW_ACCENTS[i % ROW_ACCENTS.length]}`}>
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-headline text-lg font-semibold">{cat.name_en}</h3>
                    {cat.name_ne && cat.name_ne !== cat.name_en && (
                      <p className="lang-ne text-sm text-slate">{cat.name_ne}</p>
                    )}
                    {cat.description_en && <p className="mt-1 text-sm text-slate">{cat.description_en}</p>}
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-slate transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </Reveal>
            );
          })}
          {(!categories || categories.length === 0) && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Exam categories are being added. Check back soon.
            </p>
          )}
        </div>
        {categories && categories.length > 0 && (
          <Reveal delayMs={categories.length * 60}>
            <p className="mt-6 rounded-xl border border-dashed border-border bg-surface/60 p-5 text-sm text-slate">
              <span className="font-semibold text-ink">More exam categories: </span>
              Nayab Subba, Ra.pa. Anamik, Shikshak Sewa, and more are launching soon.
            </p>
          </Reveal>
        )}
      </section>

      {/* Final CTA: a plain, warm banner - no ticket metaphor, just the
          ask and the two ways to act on it. */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col items-start gap-6 rounded-2xl bg-ink p-8 text-paper sm:flex-row sm:items-center sm:justify-between sm:p-12">
              <div>
                <h2 className="font-headline text-2xl font-semibold sm:text-3xl">
                  Ready to start your preparation?
                </h2>
                <p className="mt-2 text-paper/80">Join the early aspirants preparing for excellence.</p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Button asChild size="lg" className="w-full bg-paper text-ink hover:bg-paper/90 sm:w-auto">
                  <Link href="/signup">Create your free account</Link>
                </Button>
                <PlayStoreButton size="lg" />
              </div>
            </div>
          </Reveal>
        </div>
      </section>
      </main>
      <footer className="border-t border-border py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <BrandMark size="sm" />
                <span className="font-headline text-base font-semibold">लोकसेवा Plus</span>
              </div>
              <p className="mt-3 max-w-xs text-sm text-slate">
                Bilingual Loksewa exam preparation, built for real exam pressure.
              </p>
              <PlayStoreButton className="mt-4" />
            </div>
            {/* Explore + Legal sit side by side even on mobile (sm:contents
                drops this wrapper from the layout at sm+, so each becomes
                its own direct column in the 3-col grid above, unchanged
                from before), two full-height stacked lists made the
                footer scroll on much longer than it needed to. */}
            <div className="grid grid-cols-2 gap-4 sm:contents">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Explore</p>
                <ul className="mt-3 space-y-2 text-sm">
                  <li><Link href="/categories" className="text-slate hover:text-ink">Exam categories</Link></li>
                  <li><Link href="/syllabus" className="text-slate hover:text-ink">Loksewa syllabus</Link></li>
                  <li><Link href="/signup" className="text-slate hover:text-ink">Create account</Link></li>
                  <li><Link href="/signin" className="text-slate hover:text-ink">Sign in</Link></li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legal</p>
                <ul className="mt-3 space-y-2 text-sm">
                  <li><Link href="/terms" className="text-slate hover:text-ink">Terms of Service</Link></li>
                  <li><Link href="/privacy" className="text-slate hover:text-ink">Privacy Policy</Link></li>
                  <li><Link href="/about" className="text-slate hover:text-ink">About us</Link></li>
                  <li><Link href="/contact" className="text-slate hover:text-ink">Contact</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-border pt-6 text-center text-sm text-slate">
            © 2082 लोकसेवा Plus. सर्वाधिकार सुरक्षित।
          </div>
        </div>
      </footer>
    </div>
  );
}
