"use client";

import { useActionState } from "react";
import { login } from "@/lib/actions";

export function LoginForm() {
  const [error, action, busy] = useActionState(login, "");
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-sm font-medium">
        Password
        <input name="password" type="password" required autoFocus autoComplete="current-password" className="field mt-1" />
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn w-full">
        Log in
      </button>
    </form>
  );
}
