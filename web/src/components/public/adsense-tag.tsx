// AdSense loader, rendered only on public content pages so signed-in app
// screens (quiz, dashboard) never load or show ads.
export function AdSenseTag() {
  return (
    <script
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5960068719385122"
      crossOrigin="anonymous"
    />
  );
}
