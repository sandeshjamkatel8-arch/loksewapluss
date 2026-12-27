"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/language-context";
import { primaryNav, secondaryNav } from "./nav-items";
import { cn } from "@/lib/utils";
import { useCurrentProfile } from "@/lib/queries/profile";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BrandMark } from "@/components/brand-mark";

export function DesktopSidebar() {
  const pathname = usePathname();
  const { t } = useT();
  const { profile, user } = useCurrentProfile();
  const displayName = profile
    ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") || user?.email || "Student"
    : user?.email ?? "…";

  // primaryNav is the full mobile bottom nav (exactly 4 tabs) - all of
  // it also belongs at the top of the desktop sidebar, with
  // secondaryNav (Rank, Study Materials, and the rest) filling in below.
  const items = [...primaryNav, ...secondaryNav];

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r-2 border-[#0068fd]/50 bg-ink px-4 py-6 text-paper md:flex">
      <Link href="/app/dashboard" className="mb-8 flex items-center gap-2 px-2">
        <BrandMark />
        <span className="font-headline text-lg font-semibold">लोकसेवा Plus</span>
      </Link>

      <nav className="flex-1 space-y-2.5">
        {items.map(({ href, labelKey, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href + labelKey}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-3 text-base font-medium transition-colors",
                active ? "bg-white/10 text-paper" : "text-paper/70 hover:bg-white/5 hover:text-paper",
              )}
            >
              <Icon className="size-5" />
              {t(labelKey)}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/app/settings"
        className="flex items-center gap-3 rounded-lg border border-white/15 p-3 hover:bg-white/5"
      >
        <Avatar className="size-9">
          {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={displayName} />}
          <AvatarFallback>{displayName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="truncate text-xs text-paper/50">
            {profile ? `${profile.xp.toLocaleString()} XP` : " "}
          </p>
        </div>
      </Link>
    </aside>
  );
}
