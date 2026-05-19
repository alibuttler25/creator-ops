import {
  Brain,
  Captions,
  Smartphone,
  Layers,
  Flame,
  Link as LinkIcon,
  Sparkles,
  CheckCircle2,
  Download,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { HeroSection } from "@/components/hero-section";
import { FeatureCard } from "@/components/feature-card";

const FEATURES = [
  {
    icon: Brain,
    title: "AI Clip Detection",
    description:
      "Heuristic scoring across hooks, emotion, storytelling, and controversy to surface the most viral 60-80s moments.",
  },
  {
    icon: Captions,
    title: "Auto Captions",
    description:
      "Whisper-generated subtitles burned in with a clean, readable static style. No animations, no GPU.",
  },
  {
    icon: Smartphone,
    title: "9:16 Export",
    description:
      "Center-crop conversion to vertical without upscaling — every pixel of source quality preserved.",
  },
  {
    icon: Layers,
    title: "Batch Generation",
    description:
      "Pick any subset of detected clips. They render sequentially so 8 GB machines stay responsive.",
  },
  {
    icon: Flame,
    title: "Viral Score Ranking",
    description:
      "Each candidate gets a deterministic score so you can spot the strongest cuts at a glance.",
  },
];

const STEPS = [
  {
    icon: LinkIcon,
    title: "Paste a URL",
    description: "Drop in any YouTube link to get started.",
  },
  {
    icon: Sparkles,
    title: "AI analyzes",
    description: "Whisper transcribes, the analyzer ranks moments.",
  },
  {
    icon: CheckCircle2,
    title: "Pick clips",
    description: "Select from the ranked candidates.",
  },
  {
    icon: Download,
    title: "Download MP4s",
    description: "Captioned 9:16 clips ready for upload.",
  },
];

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <HeroSection />

        <section className="container py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              Built for creators, optimized for laptops
            </h2>
            <p className="mt-4 text-muted-foreground">
              Lightweight enough to run on an 8 GB CPU-only machine.
              No GPU, no API keys, no cloud costs.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </section>

        <section id="how-it-works" className="container py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              How it works
            </h2>
            <p className="mt-4 text-muted-foreground">
              Four steps. Fully on your machine.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <div
                key={step.title}
                className="rounded-xl border border-border/40 bg-card/40 p-6 transition-colors hover:border-border"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <step.icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="text-base font-semibold tracking-tight">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
