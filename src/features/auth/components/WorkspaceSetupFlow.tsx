"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { slugify } from "@/lib/slug";
import { createWorkspaceAction } from "@/features/auth/actions";
import {
  TEAM_SIZE_OPTIONS,
  workspaceSetupSchema,
  type TeamSize,
  type WorkspaceSetupInput,
} from "@/features/auth/schemas";

const TEAM_SIZE_LABELS: Record<TeamSize, string> = {
  "just-me": "Just me",
  "2-5": "2–5 people",
  "6-20": "6–20 people",
  "21-50": "21–50 people",
  "50+": "50+ people",
};

type Step = 0 | 1 | 2;

export function WorkspaceSetupFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<WorkspaceSetupInput>({
    resolver: zodResolver(workspaceSetupSchema),
    defaultValues: { name: "", slug: "", teamSize: "just-me" },
    mode: "onChange",
  });

  const handleNameChange = (value: string) => {
    form.setValue("name", value, { shouldValidate: true });
    const currentSlug = form.getValues("slug");
    const previousAuto = slugify(form.getValues("name"));
    if (!currentSlug || currentSlug === previousAuto) {
      form.setValue("slug", slugify(value), { shouldValidate: true });
    }
  };

  const goNext = async () => {
    const valid = await form.trigger(step === 0 ? ["name", "slug"] : ["teamSize"]);
    if (!valid) return;
    setStep((s) => Math.min((s + 1) as Step, 2) as Step);
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 0) as Step);

  const onSubmit = async (values: WorkspaceSetupInput) => {
    setSubmitting(true);
    const result = await createWorkspaceAction(values);
    if (!result.ok) {
      toast.error(result.error);
      setSubmitting(false);
      return;
    }
    setStep(2);
    toast.success(`Workspace "${result.workspace.name}" is ready`);
    router.replace("/dashboard");
    router.refresh();
  };

  return (
    <div className="space-y-8">
      <Stepper step={step} />
      <Form {...form}>
        <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {step === 0 && (
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workspace name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Acme Studios"
                        {...field}
                        onChange={(e) => handleNameChange(e.target.value)}
                      />
                    </FormControl>
                    <FormDescription>
                      This is what your team will see in the sidebar.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workspace URL</FormLabel>
                    <FormControl>
                      <div className="flex items-center overflow-hidden rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background">
                        <span className="select-none pl-3 pr-1 text-sm text-muted-foreground">
                          creatorops.app/
                        </span>
                        <input
                          {...field}
                          className="h-10 flex-1 bg-transparent px-1 text-sm focus:outline-none"
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end">
                <Button type="button" onClick={goNext}>
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="teamSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>How big is your team?</FormLabel>
                    <FormDescription>
                      We use this to tune defaults — you can change it later.
                    </FormDescription>
                    <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
                      {TEAM_SIZE_OPTIONS.map((opt) => (
                        <button
                          type="button"
                          key={opt}
                          onClick={() => field.onChange(opt)}
                          className={cn(
                            "rounded-md border border-input bg-background px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                            field.value === opt &&
                              "border-primary bg-primary/10 text-foreground ring-1 ring-primary",
                          )}
                        >
                          {TEAM_SIZE_LABELS[opt]}
                        </button>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-between">
                <Button type="button" variant="ghost" onClick={goBack}>
                  Back
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating workspace…" : "Create workspace"}
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15">
                <Check className="h-6 w-6 text-primary" />
              </div>
              <p className="text-lg font-medium">Workspace ready</p>
              <p className="text-sm text-muted-foreground">Redirecting to your dashboard…</p>
            </div>
          )}
        </form>
      </Form>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const steps: { label: string; index: Step }[] = [
    { label: "Name", index: 0 },
    { label: "Team", index: 1 },
    { label: "Done", index: 2 },
  ];
  return (
    <ol className="flex items-center justify-between gap-2 text-xs">
      {steps.map((s, i) => (
        <li key={s.label} className="flex flex-1 items-center gap-2">
          <span
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full border text-[0.625rem] font-medium",
              step === s.index
                ? "border-primary bg-primary text-primary-foreground"
                : step > s.index
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-input text-muted-foreground",
            )}
          >
            {step > s.index ? <Check className="h-3 w-3" /> : i + 1}
          </span>
          <span
            className={cn(
              "uppercase tracking-wider",
              step === s.index ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {s.label}
          </span>
          {i < steps.length - 1 && (
            <span
              className={cn("ml-1 h-px flex-1", step > s.index ? "bg-primary/60" : "bg-border")}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
