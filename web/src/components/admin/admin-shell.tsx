"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BookOpen, HelpCircle, LogOut, Menu, Plus } from "lucide-react";
import { adminNav } from "./admin-nav-items";
import { AdminSearch } from "./admin-search";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCurrentProfile } from "@/lib/queries/profile";
import { useTheme } from "@/lib/theme-context";
import { roleLabel } from "@/lib/role-labels";
import { AnnotationTool } from "./annotation-tool";

// Staff-facing tool - always English, independent of the student-facing
// EN/NE toggle (which is a per-browser localStorage value, so an admin
// who also uses the student side, or ever flips the toggle once, would
// otherwise see the whole admin panel switch to Nepali).
const ADMIN_SHELL_STRINGS = {
  brandName: "Loksewa Plus",
  brandSubtitle: "Admin Panel",
  newQuestion: "New Question",
  help: "Help",
  logOut: "Log out",
};

/** The nav list + account actions shared by the permanent desktop
 *  sidebar and the slide-over drawer used below `lg` (tablets like an
 *  iPad portrait, and phones) - previously that content only ever
 *  existed inside a `hidden lg:flex` aside, so anything under 1024px
 *  wide had no way to navigate the admin panel at all beyond the one
 *  page it landed on. */
function AdminNavContent({
  pathname,
  profile,
  onLogout,
  onNavigate,
}: {
  pathname: string;
  profile: { role: string } | null | undefined;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  return (
    <>
      <nav className="flex-1 space-y-1">
        {adminNav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-white/10 text-paper" : "text-paper/70 hover:bg-white/5 hover:text-paper",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-white/10 pt-3 text-sm text-paper/70">
        {profile?.role && profile.role !== "admin" && (
          <p className="px-3 pb-1 text-xs text-paper/40">
            Signed in as <span className="uppercase">{roleLabel(profile.role)}</span> - delete and export are admin-only.
          </p>
        )}
        <Link href="/admin/help" onClick={onNavigate} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/10">
          <HelpCircle className="size-4" /> Help
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10"
        >
          <LogOut className="size-4" /> Log out
        </button>
      </div>
    </>
  );
}

export function AdminShell({ children, title }: { children: React.ReactNode; title: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, user, signOut } = useCurrentProfile();
  const { readingMode, setReadingMode } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  const s = (key: keyof typeof ADMIN_SHELL_STRINGS) => ADMIN_SHELL_STRINGS[key];
  const initial = (profile?.first_name || user?.email || "A").charAt(0).toUpperCase();
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ");

  async function handleLogout() {
    await signOut();
    router.push("/");
  }

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-20 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r-2 border-[#0068fd]/50 bg-ink px-4 py-6 text-paper lg:flex">
        <Link href="/admin" className="mb-6 px-2">
          <p className="font-headline text-lg font-semibold">{s("brandName")}</p>
          <p className="text-xs text-paper/50">{s("brandSubtitle")}</p>
        </Link>

        <Button asChild variant="primary" className="mb-6 justify-start">
          <Link href="/admin/questions/new">
            <Plus className="size-4" /> {s("newQuestion")}
          </Link>
        </Button>

        <AdminNavContent pathname={pathname} profile={profile} onLogout={handleLogout} />
      </aside>

      {/* Below lg (tablets in portrait, phones): a slide-over drawer
          with the exact same nav, opened from the header's menu
          button - the desktop aside is display:none here, so without
          this there is no way to reach any other admin page at all. */}
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="right" className="flex w-72 max-w-[85vw] flex-col gap-0 bg-ink p-0 text-paper lg:hidden">
          <div className="flex flex-col gap-4 overflow-y-auto p-4">
            <SheetTitle className="text-paper">{s("brandName")}</SheetTitle>
            <Button asChild variant="primary" className="justify-start" onClick={() => setNavOpen(false)}>
              <Link href="/admin/questions/new">
                <Plus className="size-4" /> {s("newQuestion")}
              </Link>
            </Button>
            <AdminNavContent pathname={pathname} profile={profile} onLogout={handleLogout} onNavigate={() => setNavOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b-2 border-[#0068fd]/50 bg-card px-4 py-3 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            aria-label="Open menu"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground lg:hidden"
          >
            <Menu className="size-4" />
          </button>
          <AdminSearch />
          <h1 className="font-headline text-lg font-semibold text-foreground lg:hidden">{title}</h1>
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => setReadingMode(!readingMode)}
              aria-pressed={readingMode}
              title="Reading mode - warmer, serif styling for long text, independent of theme"
              className={cn(
                "flex size-9 items-center justify-center rounded-full border border-border",
                readingMode ? "bg-ink text-paper" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BookOpen className="size-4" />
            </button>
            <AnnotationTool />
            <button
              type="button"
              disabled
              title="Notifications are coming soon"
              className="flex size-9 items-center justify-center rounded-full border border-border opacity-50"
            >
              <Bell className="size-4" />
            </button>
            <Avatar className="size-9">
              {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={fullName} />}
              <AvatarFallback>{initial}</AvatarFallback>
            </Avatar>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6">
          <h1 className="mb-5 hidden font-headline text-2xl font-semibold text-foreground lg:block">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
