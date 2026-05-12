import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  fullName: z.string().min(2, "Enter your full name").max(120),
  email: z.string().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Password is too long")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email("Enter a valid email address"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const TEAM_SIZE_OPTIONS = ["just-me", "2-5", "6-20", "21-50", "50+"] as const;
export type TeamSize = (typeof TEAM_SIZE_OPTIONS)[number];

export const workspaceSetupSchema = z.object({
  name: z.string().min(2, "Workspace name is required").max(80),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(48, "Slug is too long")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers, and dashes only"),
  teamSize: z.enum(TEAM_SIZE_OPTIONS),
});

export type WorkspaceSetupInput = z.infer<typeof workspaceSetupSchema>;
