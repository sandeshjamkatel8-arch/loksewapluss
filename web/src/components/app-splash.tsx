"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { Capacitor } from "@capacitor/core";
import { useCurrentProfile } from "@/lib/queries/profile";

const SESSION_KEY = "loksewaplus:splash-shown";

// Long enough that the brand animation reads as intentional rather
// than a flicker; short enough not to feel like a delay on its own.
// Only applies on the web - on native the OS splash already played
// this exact reveal (navy + the launcher icon) before the WebView
// even started, so doing it again here read as two stacked splash
// screens back to back. Native instead just holds a blank navy cover
// (no icon, no animation) until ready, continuing the same frame the
// OS handed off rather than re-opening with a second reveal.
const MIN_VISIBLE_MS = 700;
const MIN_VISIBLE_MS_NATIVE = 0;
// Safety net so a slow/broken auth check can't hold the splash up
// forever, it force-exits here regardless of readiness.
const MAX_VISIBLE_MS = 4000;
const EXIT_DURATION_MS = 450;

/**
 * Animated branding screen shown once per session on cold load, on
 * both the website and the Android app. Android still shows its own
 * native static launch image first (android:windowBackground); that
 * frame is an unavoidable OS-level thing that paints before the
 * WebView/JS has even started, so it can't be this animation or run
 * any longer than the OS takes to hand off. This component is what
 * actually runs afterward on both platforms, so it's the one place
 * that needs to match - previously it was skipped entirely on native,
 * leaving Android with only that static image and no real animated
 * loading screen at all.
 *
 * Exit is gated on auth/profile readiness (not just a fixed timer):
 * previously the splash always hid after exactly 2200ms regardless of
 * whether the session/profile check underneath had finished, so on a
 * slower load the real page would flash its still-loading shell
 * through the fade-out and then show its own spinner anyway, reading
 * as two stacked loading screens instead of one clean handoff.
 *
 * No app-version text anywhere on this screen, deliberately: it's a
 * loading state, not a status report, and a version number here is
 * one more thing to go stale.
 */
export function AppSplash() {
  // Always starts "visible" - on both the server render and the
  // client's first render, so there's no hydration mismatch (a lazy
  // initializer reading sessionStorage would make server and client
  // disagree). This is deliberate: it means the splash covers the
  // real page from the very first paint on every load, cold or not.
  // A repeat load (sessionStorage already has the flag) corrects
  // itself a moment later, below, via useLayoutEffect specifically so
  // that correction happens before the browser paints anything,
  // otherwise the real (signin/dashboard) page would flash through
  // underneath for a frame before this splash caught up and covered
  // it, which read as two stacked loading screens instead of one.
  const [phase, setPhase] = useState<"hidden" | "visible" | "exiting">("visible");
  const [minElapsed, setMinElapsed] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const startedRef = useRef(false);
  const { isLoading: authLoading } = useCurrentProfile();

  useLayoutEffect(() => {
    // Strict Mode (dev) mounts every component twice; the ref (unlike
    // a plain guarded early-return) survives that so this body still
    // only ever runs once per real mount.
    if (startedRef.current) return;
    startedRef.current = true;
    // Decided here (useLayoutEffect, before first paint) rather than
    // at render time, so there's no hydration mismatch between the
    // server render and the client's native/web branch.
    setIsNative(Capacitor.isNativePlatform());
    if (window.sessionStorage.getItem(SESSION_KEY)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deliberate: this is the pre-paint correction described above, not state synced from an external system.
      setPhase("hidden");
      return;
    }
    window.sessionStorage.setItem(SESSION_KEY, "1");
    // Already "visible" from the initial state, nothing more to do
    // here, the timers below take it from here.
  }, []);

  // One timer per phase, not several scheduled together off "visible":
  // a single effect keyed on `phase` that fires more than one setTimeout
  // re-runs when phase flips to "exiting" (its own dependency), and
  // that re-run's cleanup can cancel a still-pending later timer before
  // the guard blocks rescheduling it, phase gets permanently stuck,
  // opacity 0 but still `fixed inset-0` in the DOM, silently eating
  // every click on the page forever. Caught by a Playwright click that
  // timed out in production. Splitting into one timer per phase/job
  // fixes it: each effect schedules only its own next step.
  useEffect(() => {
    if (phase !== "visible") return;
    const minTimer = setTimeout(() => setMinElapsed(true), isNative ? MIN_VISIBLE_MS_NATIVE : MIN_VISIBLE_MS);
    const maxTimer = setTimeout(() => setPhase("exiting"), MAX_VISIBLE_MS);
    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, [phase, isNative]);

  useEffect(() => {
    if (phase === "visible" && minElapsed && !authLoading) setPhase("exiting");
  }, [phase, minElapsed, authLoading]);

  useEffect(() => {
    if (phase !== "exiting") return;
    const t = setTimeout(() => {
      // Clears the inline navy background layout.tsx's init script
      // forces for this same cold-start path, otherwise it outlives
      // the splash and permanently overrides the real (light-theme)
      // page background underneath for the rest of the session.
      document.documentElement.style.background = "";
      setPhase("hidden");
    }, EXIT_DURATION_MS);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "hidden") return null;

  // On native, the OS SplashScreen already showed the splash color +
  // the launcher icon before the WebView even started - this just
  // holds that same blank backdrop in place until the page is ready,
  // so the handoff reads as one continuous screen instead of a second
  // splash popping in on top of the first. #00040f matches the new
  // icon set's own splash background exactly (see colors.xml).
  if (isNative) {
    return (
      <div
        className={`fixed inset-0 z-[100] bg-[#00040f] transition-opacity duration-[450ms] ease-out ${
          phase === "exiting" ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#00040f] transition-opacity duration-[450ms] ease-out ${
        phase === "exiting" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      aria-hidden="true"
    >
      {/* Soft glow behind the icon in the new logo's own blue, not the
          old navy brand ink. */}
      <div
        className="pointer-events-none absolute size-[32rem] rounded-full bg-[#0068fd]/25 blur-[90px]"
        aria-hidden
      />

      <div className="animate-splash-in relative flex flex-col items-center gap-6">
        <div className="relative size-24 overflow-hidden rounded-[1.75rem] ring-1 ring-white/10">
          <Image src="/icon-512.png" alt="" fill sizes="96px" className="object-cover" priority />
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <p className="text-2xl font-bold tracking-tight text-paper">
            Loksewa <span className="text-flag">Plus</span>
          </p>
          <p className="lang-ne text-sm text-paper/60">लोकसेवा तयारीको डिजिटल साथी</p>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="size-1.5 animate-bounce rounded-full bg-paper/50"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
