import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { LoginForm } from "./LoginForm";
import type { JSX } from "react";

export const dynamic = "force-dynamic";

/**
 * An admin with a live session goes straight to the panel. The session is checked in the
 * database (not only the token signature), so a revoked session can still reach the form.
 */
export default async function LoginPage(): Promise<JSX.Element> {
  if (await getCurrentUser()) redirect("/admin");
  return <LoginForm />;
}
