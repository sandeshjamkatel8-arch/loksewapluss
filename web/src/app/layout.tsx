import type { Metadata, Viewport } from "next";
import { Poppins, Mukta, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { QueryClientProvider } from "@/lib/query-client-provider";
import { ThemeProvider } from "@/lib/theme-context";
import { AppSplash } from "@/components/app-splash";
import { NativeOAuthListener } from "@/components/native-oauth-listener";
import { NativeBackButton } from "@/components/native-back-button";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { MobileWebAppBanner } from "@/components/mobile-web-app-banner";

// Runs before hydration so a stored "dark"/"system"+OS-dark choice
// doesn't flash light first. Light stays the default with no script at
// all - see globals.css for why prefers-color-scheme is deliberately
// not auto-applied.
//
// Also forces the very first paint's background to the same splash
// color as AppSplash (#00040f) whenever that splash is about to show,
// otherwise there's a brief but visible flash of the default light
// background between the native Android launch screen (already that
// color) and AppSplash actually mounting client-side,
// which reads as the loading screen stuttering/restarting rather than
// one continuous screen. Only forced on this cold-start path (guarded
// by the same sessionStorage flag AppSplash itself checks) so normal
// page loads/navigations after the splash has already shown aren't
// affected.
const themeInitScript = `
(function () {
  try {
    var stored = window.localStorage.getItem("loksewaplus:theme");
    var theme = stored === "dark" || stored === "system" ? stored : "light";
    if (theme === "system") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.dataset.theme = theme;
    var scale = window.localStorage.getItem("loksewaplus:font-scale");
    if (scale === "large") document.documentElement.style.fontSize = "112.5%";
    if (scale === "xlarge") document.documentElement.style.fontSize = "125%";
    if (!window.sessionStorage.getItem("loksewaplus:splash-shown")) {
      document.documentElement.style.background = "#00040f";
    }
  } catch (e) {}
})();
`;

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal"],
  display: "swap",
});

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["devanagari", "latin"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// Headings only (see --font-headline in globals.css) - Poppins' round,
// geometric letterforms read as a friendly consumer-app typeface, which
// fights the official-document/ledger identity built everywhere else
// (REG. NO. strips, exhibit tags, the admit-card CTA). Plex Sans is the
// same type family as the mono font already used for data/labels, with
// a sturdier, more institutional character - headings only, body text
// keeps Poppins unchanged.
const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const SITE_URL = "https://www.loksewaplus.com";
const SITE_DESCRIPTION =
  "Prepare for Nepal's Loksewa exams in Nepali and English with a reviewed question bank, an official syllabus library, a typing test with Kharidar marks, and a community to ask and answer.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Loksewa Plus - Bilingual Loksewa Exam Preparation",
    template: "%s | Loksewa Plus",
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  other: {
    "google-adsense-account": "ca-pub-5960068719385122",
  },
  verification: {
    google: "m8LLdBll9eHXHx0OfPDkW1AZG3gr_U8SdbDZTODX5N4",
    other: {
      "msvalidate.01": "C31424DB5EBBDAEF265B81C2319DF9A3",
    },
  },
  keywords: [
    "loksewa",
    "loksewa aayog",
    "loksewa preparation",
    "lok sewa exam",
    "nepal public service commission",
    "loksewa question bank",
    "loksewa mock test",
    "psc nepal exam preparation",
    "loksewa practice",
    "loksewa mcq",
    "exam practice questions",
    "online exam practice",
    "mcq questions",
    "mcq practice",
    "online mcq test",
    "mock test",
    "practice test",
    "model questions",
    "question bank",
    "quiz questions",
    "online quiz",
    "free online test",
    "daily quiz",
    "daily mcq",
    "general knowledge",
    "gk questions",
    "nepal gk",
    "current affairs",
    "current affairs quiz",
    "educational quiz",
    "exam preparation",
    "study materials",
    "previous year questions",
    "questions and answers",
    "multiple choice questions",
    "practice questions",
    "nepal exam preparation",
    "nepal education",
    "student quiz",
    "nepali mcq",
    "नेपाली प्रश्न उत्तर",
    "सामान्य ज्ञान",
    "सामान्य ज्ञान प्रश्न",
    "अभ्यास प्रश्न",
    "मोडेल प्रश्न",
    "अनलाइन टेस्ट",
    "प्रश्न बैंक",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Loksewa Plus",
    title: "Loksewa Plus - Bilingual Loksewa Exam Preparation",
    description: SITE_DESCRIPTION,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Loksewa Plus" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Loksewa Plus - Bilingual Loksewa Exam Preparation",
    description: SITE_DESCRIPTION,
    images: ["/og-image.png"],
  },
};

// Without this, mobile browsers (and the Android WebView) lay the
// page out on a wide desktop-like virtual canvas and zoom-to-fit it,
// which is why the md: desktop sidebar was showing up on phones, and
// why the whole page could be panned/moved around like a photo instead
// of behaving like an app screen.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0061fd",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${mukta.variable} ${ibmPlexMono.variable} ${ibmPlexSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "zj89dkbiyv");
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-V76HVJN7YV" strategy="afterInteractive" />
        <Script id="ga-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-V76HVJN7YV');
          `}
        </Script>
        <ThemeProvider>
          <QueryClientProvider>
            <LanguageProvider>
              <AppSplash />
              <NativeOAuthListener />
              <NativeBackButton />
              <ServiceWorkerRegister />
              <MobileWebAppBanner />
              {children}
              {/* Always mounted; toggles via the data-reading attribute
                  theme-context.tsx sets on <html>, see globals.css. */}
              <div className="reading-mode-overlay" aria-hidden="true" />
            </LanguageProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
