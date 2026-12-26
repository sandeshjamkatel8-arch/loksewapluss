import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-8",
  md: "size-9",
} as const;

/**
 * The small inline logo mark used in every header/sidebar/footer next
 * to the "Loksewa Plus" wordmark — renders the actual brand icon (see
 * app-splash.tsx and the Android mipmap icons, same source image).
 */
export function BrandMark({ size = "md", className }: { size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("relative flex shrink-0 overflow-hidden rounded-lg", SIZES[size], className)}>
      <Image src="/icon-192.png" alt="" fill sizes="36px" className="object-cover" />
    </span>
  );
}
