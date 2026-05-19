import { URLInput } from "./url-input";

export function HeroSection() {
  return (
    <section className="container py-20 sm:py-28 lg:py-36">
      <div className="mx-auto max-w-3xl text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs text-muted-foreground mb-6">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
          AI Auto Clipper · MVP
        </div>
        <h1 className="text-balance text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05]">
          Turn long videos into{" "}
          <span className="text-primary">viral clips</span>.
        </h1>
        <p className="mt-5 text-balance text-lg text-muted-foreground sm:text-xl">
          Paste a YouTube URL. AI finds the best 60-80 second moments,
          captions them, and exports vertical 9:16 MP4s — fully on your machine.
        </p>
        <div className="mt-10">
          <URLInput />
          <p className="mt-3 text-xs text-muted-foreground">
            Runs locally · CPU-only · No API keys
          </p>
        </div>
      </div>
    </section>
  );
}
