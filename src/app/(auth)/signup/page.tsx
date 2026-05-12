"use client";

import Link from "next/link";
import { useState } from "react";

import { SignupForm } from "@/features/auth/components/SignupForm";
import { WorkspaceSetupFlow } from "@/features/auth/components/WorkspaceSetupFlow";

type Stage = "credentials" | "workspace" | "verify-email";

export default function SignupPage() {
  const [stage, setStage] = useState<Stage>("credentials");

  if (stage === "workspace") {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Create your workspace</h1>
          <p className="text-sm text-muted-foreground">
            A workspace keeps your team, tasks, and uploads in one place.
          </p>
        </div>
        <WorkspaceSetupFlow />
      </div>
    );
  }

  if (stage === "verify-email") {
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          We&apos;ve sent a confirmation link. Once you verify, return here and{" "}
          <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
            sign in
          </Link>{" "}
          to finish setting up your workspace.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm text-muted-foreground">
          Start coordinating your creator team in minutes.
        </p>
      </div>
      <SignupForm
        onSuccess={(status) => setStage(status === "session" ? "workspace" : "verify-email")}
      />
    </div>
  );
}
