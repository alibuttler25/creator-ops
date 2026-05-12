import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: GitBranch,
    title: "Workflow Pipelines",
    description:
      "Move every video through an 8-stage pipeline from idea to upload — no more guessing what's blocking who.",
  },
  {
    icon: ClipboardList,
    title: "Task Management",
    description:
      "Assign, prioritize, and triage with built-in revision rounds, due dates, and on-time SLAs.",
  },
  {
    icon: ShieldCheck,
    title: "Team Accountability",
    description:
      "Reputation points, progress scores, and weekly summaries surface who's shipping and who's stuck.",
  },
  {
    icon: CheckCircle2,
    title: "Approval System",
    description:
      "Revision requests, approver sign-off, and an audit trail of every change — wired straight into comments.",
  },
  {
    icon: UploadCloud,
    title: "Upload Coordination",
    description:
      "Daily upload caps, presigned R2 transfers, and auto-expiring files keep storage tight and predictable.",
  },
  {
    icon: BarChart3,
    title: "Analytics",
    description:
      "Cycle time, revision rates, on-time delivery, per-stage throughput — exportable to your dashboards.",
  },
];

const WORKFLOW_STAGES = [
  "Idea",
  "Script",
  "AI Generate",
  "Edit",
  "Thumbnail",
  "Review",
  "Upload",
  "Done",
];

const PRICING = [
  {
    name: "Free",
    tagline: "For solo creators getting organized.",
    price: "$0",
    cadence: "forever",
    cta: "Start free",
    href: "/signup",
    features: [
      "Up to 3 team members",
      "1 workspace",
      "Core pipeline + tasks",
      "7-day activity history",
      "Community support",
    ],
    highlight: false,
  },
  {
    name: "Pro",
    tagline: "For growing creator teams.",
    price: "$24",
    cadence: "per seat / month",
    cta: "Start 14-day trial",
    href: "/signup",
    features: [
      "Unlimited members",
      "Unlimited workspaces",
      "Approval system + reputation",
      "Analytics dashboards",
      "Priority email support",
    ],
    highlight: true,
  },
  {
    name: "Enterprise",
    tagline: "For studios & agencies.",
    price: "Custom",
    cadence: "tailored to your org",
    cta: "Talk to sales",
    href: "mailto:sales@creatorops.app",
    features: [
      "SSO + SCIM provisioning",
      "Dedicated success manager",
      "Custom retention windows",
      "SOC 2 + audit log exports",
      "99.9% uptime SLA",
    ],
    highlight: false,
  },
];

const FAQ = [
  {
    q: "How is CreatorOps different from Notion or Asana?",
    a: "CreatorOps is built around the creator content pipeline — script → thumbnail → upload — not a generic kanban board. Approvals, revision rounds, upload coordination, and reputation are first-class instead of bolted on.",
  },
  {
    q: "Where are uploaded files stored?",
    a: "Uploads go to your Cloudflare R2 bucket via presigned URLs. We never sit in the data path. Files default to a 30-day expiration so storage costs stay predictable.",
  },
  {
    q: "Can I invite freelancers without giving them everything?",
    a: "Yes. Members are scoped per workspace with five roles — owner, manager, creator, editor, uploader — and Supabase row-level security enforces isolation at the database layer.",
  },
  {
    q: "Do you support SSO and SCIM?",
    a: "SSO via Google, Microsoft, and SAML 2.0 plus SCIM provisioning are included on the Enterprise tier. Talk to us if you need them earlier.",
  },
  {
    q: "Is there an API?",
    a: "Every action is backed by Supabase + edge functions. A typed REST API and outbound webhooks are on the Pro and Enterprise tiers.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <BackgroundGradient />
      <SiteHeader />
      <main className="relative z-10">
        <Hero />
        <FeaturesSection />
        <WorkflowSection />
        <PricingSection />
        <FaqSection />
        <CtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}

function BackgroundGradient() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[640px] bg-[radial-gradient(ellipse_at_top,_hsl(217_91%_60%_/_0.15),_transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 [background-image:linear-gradient(to_right,hsl(var(--border)/0.4)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.4)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
      />
    </>
  );
}

function SiteHeader() {
  return (
    <header className="relative z-20">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            CO
          </span>
          CreatorOps
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#features" className="transition-colors hover:text-foreground">
            Features
          </a>
          <a href="#workflow" className="transition-colors hover:text-foreground">
            Workflow
          </a>
          <a href="#pricing" className="transition-colors hover:text-foreground">
            Pricing
          </a>
          <a href="#faq" className="transition-colors hover:text-foreground">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 pb-24 pt-16 text-center sm:pt-24">
      <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        New: AI-assisted script + thumbnail review
      </div>
      <h1 className="mx-auto mt-6 max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
        The Operational Command Center for{" "}
        <span className="bg-gradient-to-r from-primary to-sky-400 bg-clip-text text-transparent">
          Creator Teams
        </span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-balance text-base text-muted-foreground sm:text-lg">
        CreatorOps gives content agencies and creator teams one shared pipeline — from idea to
        upload — so nothing falls through the cracks and every video ships on time.
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/signup">
            Get started free
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <a href="#workflow">View demo</a>
        </Button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        No credit card required · Free forever for solo creators
      </p>
    </section>
  );
}

function FeaturesSection() {
  return (
    <section id="features" className="relative mx-auto max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="Features"
        title="Everything your team needs to ship consistently"
        description="Built specifically for the rhythms of a creator team — not a generic project tracker forced into the role."
      />
      <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="group rounded-xl border border-border/60 bg-card/50 p-6 transition-colors hover:border-primary/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border/60 bg-background/60 text-primary">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section id="workflow" className="relative mx-auto max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="Workflow"
        title="An 8-stage pipeline tuned for video"
        description="Every task flows through the same stages, so anyone on the team can pick up where someone else left off."
      />
      <div className="mt-12 rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-10">
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {WORKFLOW_STAGES.map((stage, i) => (
            <li
              key={stage}
              className="relative flex items-center gap-2 rounded-md border border-border/60 bg-background/60 px-3 py-3 text-sm"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-medium text-primary">
                {i + 1}
              </span>
              <span className="truncate">{stage}</span>
            </li>
          ))}
        </ol>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <WorkflowFact
            icon={Bell}
            title="Automatic handoffs"
            description="When a stage completes, the next assignee is notified in-app and by email."
          />
          <WorkflowFact
            icon={Users}
            title="Role-based visibility"
            description="Editors only see edit-stage work. Uploaders only see upload-ready. Less noise, faster execution."
          />
          <WorkflowFact
            icon={BarChart3}
            title="Per-stage analytics"
            description="See exactly where videos are stalling and tighten the slowest hop in your pipeline."
          />
        </div>
      </div>
    </section>
  );
}

function WorkflowFact({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border/60 bg-background/60 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function PricingSection() {
  return (
    <section id="pricing" className="relative mx-auto max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="Pricing"
        title="Simple, transparent plans"
        description="Start free, upgrade when your team needs it. Cancel any time."
      />
      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PRICING.map((tier) => (
          <div
            key={tier.name}
            className={
              tier.highlight
                ? "relative rounded-xl border-2 border-primary bg-card/60 p-8 shadow-[0_0_0_4px_hsl(217_91%_60%_/_0.1)]"
                : "rounded-xl border border-border/60 bg-card/40 p-8"
            }
          >
            {tier.highlight && (
              <span className="absolute -top-3 right-6 rounded-full bg-primary px-2.5 py-1 text-[0.625rem] font-medium uppercase tracking-wider text-primary-foreground">
                Most popular
              </span>
            )}
            <h3 className="text-lg font-semibold">{tier.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{tier.tagline}</p>
            <div className="mt-6 flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-tight">{tier.price}</span>
              <span className="text-sm text-muted-foreground">{tier.cadence}</span>
            </div>
            <Button
              asChild
              variant={tier.highlight ? "default" : "outline"}
              className="mt-6 w-full"
            >
              <Link href={tier.href}>{tier.cta}</Link>
            </Button>
            <ul className="mt-8 space-y-3 text-sm">
              {tier.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section id="faq" className="relative mx-auto max-w-3xl px-6 py-24">
      <SectionHeading
        eyebrow="FAQ"
        title="Frequently asked questions"
        description="Can't find what you're looking for? Email hello@creatorops.app."
      />
      <div className="mt-10 divide-y divide-border/60 rounded-xl border border-border/60 bg-card/40">
        {FAQ.map((item) => (
          <details key={item.q} className="group p-6 open:bg-card/60">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-medium">
              {item.q}
              <span className="ml-4 text-muted-foreground transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function CtaSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 pb-24">
      <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-primary/15 via-card/60 to-card/40 p-10 text-center sm:p-16">
        <h2 className="mx-auto max-w-2xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Ship your next video on schedule.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
          Set up your workspace in under five minutes. Bring your team. Start coordinating.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/signup">
              Get started free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            CO
          </span>
          <span className="text-foreground">CreatorOps</span>
          <span className="hidden sm:inline">· © {new Date().getFullYear()}</span>
        </div>
        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <a href="#features" className="hover:text-foreground">
            Features
          </a>
          <a href="#pricing" className="hover:text-foreground">
            Pricing
          </a>
          <Link href="/login" className="hover:text-foreground">
            Sign in
          </Link>
          <Link href="/signup" className="hover:text-foreground">
            Get started
          </Link>
        </nav>
      </div>
    </footer>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      <p className="mt-3 text-balance text-sm text-muted-foreground sm:text-base">{description}</p>
    </div>
  );
}
