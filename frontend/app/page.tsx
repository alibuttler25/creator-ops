import URLInput from "@/components/URLInput";

export default function HomePage() {
  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          AI Auto Clipper
        </h1>
        <p className="text-gray-400">
          Paste a YouTube URL and we&apos;ll cut viral clips for you.
        </p>
      </header>
      <URLInput />
    </section>
  );
}
