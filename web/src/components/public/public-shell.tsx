import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { AdSenseTag } from "@/components/public/adsense-tag";

const NAV = [
  { href: "/categories", label: "Exams" },
  { href: "/syllabus", label: "Syllabus" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-paper/95 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur sm:px-6">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2">
          <BrandMark />
          <span className="font-headline text-lg font-semibold">Loksewa Plus</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-slate hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <Button asChild size="sm">
          <Link href="/signup">Get started</Link>
        </Button>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-paper px-4 py-10 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-headline text-lg font-semibold">Loksewa Plus</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm text-slate">
            Free bilingual Loksewa preparation: reviewed practice questions, official syllabus, typing test and a
            community to ask and answer.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-slate">
            <li><Link href="/categories" className="hover:text-ink">Exam categories</Link></li>
            <li><Link href="/syllabus" className="hover:text-ink">Loksewa syllabus</Link></li>
            <li><Link href="/signup" className="hover:text-ink">Create free account</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Company</p>
          <ul className="mt-3 space-y-2 text-sm text-slate">
            <li><Link href="/about" className="hover:text-ink">About us</Link></li>
            <li><Link href="/contact" className="hover:text-ink">Contact</Link></li>
            <li><Link href="/privacy" className="hover:text-ink">Privacy policy</Link></li>
            <li><Link href="/terms" className="hover:text-ink">Terms of use</Link></li>
          </ul>
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-6xl border-t border-border pt-5 text-xs text-slate">
        © {new Date().getFullYear()} Loksewa Plus. An independent preparation platform, not affiliated with the Lok Sewa Aayog
        (Public Service Commission, Nepal).
      </p>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink" data-theme="light">
      <AdSenseTag />
      <PublicHeader />
      {children}
      <PublicFooter />
    </div>
  );
}
