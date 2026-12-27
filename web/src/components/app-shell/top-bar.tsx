"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { NotificationBell } from "./notification-bell";
import { GlobalSearch } from "./global-search";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useCurrentProfile } from "@/lib/queries/profile";
import { useTheme } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

export function TopBar({ title }: { title?: string }) {
  const { profile, user } = useCurrentProfile();
  const { readingMode, setReadingMode } = useTheme();
  const initial = (profile?.first_name || user?.email || "?").charAt(0).toUpperCase();
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ");

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-[#0068fd]/50 bg-card/95 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur sm:px-6">
      <div className="min-w-0">
        {title ? (
          <h1 className="truncate font-headline text-lg font-semibold sm:text-xl">{title}</h1>
        ) : (
          <span className="font-headline text-lg font-semibold md:hidden">लोकसेवा Plus</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <GlobalSearch />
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
        <NotificationBell />
        <Link href="/app/settings" className="md:hidden" aria-label="Your profile">
          <Avatar className="size-9">
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={fullName} />}
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
        </Link>
      </div>
    </header>
  );
}
