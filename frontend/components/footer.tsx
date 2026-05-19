export function Footer() {
  return (
    <footer className="border-t border-border/40 py-8 mt-24">
      <div className="container flex flex-col items-center gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} Creator Ops — AI Auto Clipper.</p>
        <p className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Local backend · CPU-only · 8 GB RAM
        </p>
      </div>
    </footer>
  );
}
