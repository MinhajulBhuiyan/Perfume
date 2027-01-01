import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasSession, loginReady } from "@/lib/session";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await hasSession()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="card w-full max-w-sm p-8">
        <h1 className="text-2xl font-semibold">Operator panel</h1>
        {loginReady() ? (
          <LoginForm />
        ) : (
          <p role="alert" className="mt-4 text-sm text-danger">
            Login is turned off. Set <code>ADMIN_PASSWORD</code> in <code>apps/admin/.env.local</code> and restart the panel.
          </p>
        )}
      </div>
    </main>
  );
}
