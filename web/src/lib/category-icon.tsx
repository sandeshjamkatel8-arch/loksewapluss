import {
  Building2,
  ClipboardCheck,
  FileLock2,
  Globe,
  GraduationCap,
  Landmark,
  Shield,
  Sprout,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  shield: Shield,
  "grad-cap": GraduationCap,
  bank: Landmark,
  "file-lock": FileLock2,
};

// Falls back to a slug hint so categories without a distinct icon set
// in the CMS don't all render as the same shield - shared by every
// screen that lists categories (dashboard Practice grid, Explore)
// so they always agree on which icon a category gets.
export function categoryIcon(cat: { icon: string | null; slug: string }): LucideIcon {
  if (cat.icon && CATEGORY_ICONS[cat.icon] && cat.icon !== "shield") return CATEGORY_ICONS[cat.icon];
  const slug = cat.slug.toLowerCase();
  if (slug.includes("agri") || slug.includes("veter")) return Sprout;
  if (slug.includes("current")) return Globe;
  if (slug.includes("pretest") || slug.includes("test")) return ClipboardCheck;
  if (slug.includes("sanstha") || slug.includes("sangathit")) return Building2;
  if (slug.includes("loksewa")) return Landmark;
  return CATEGORY_ICONS[cat.icon ?? ""] ?? Shield;
}

// A small, fixed rotation of the app's own brand accents (never a rainbow
// gradient) so tiles read as distinct posts at a glance instead of a wall
// of identical icons.
const TILE_ACCENTS = ["text-secondary-fg", "text-correct-fg", "text-flag-fg", "text-foreground"];
export function tileAccent(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TILE_ACCENTS[h % TILE_ACCENTS.length];
}
