import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/oims/field";
import { homeFor, store } from "@/lib/inventory";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Office Inventory Management System" },
      {
        name: "description",
        content: "Sign in to manage office assets, supplies, issues and repairs.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function signIn(u: string, p: string) {
    if (!u.trim() || !p) {
      setError("Enter your username and password");
      return;
    }

    const user = store.login(u, p);

    if (!user) {
      setError("Incorrect username or password");
      return;
    }

    navigate({ to: homeFor(user.role), replace: true });
  }

  return (
    <div className="workspace-surface grid min-h-screen grid-cols-1 text-foreground lg:grid-cols-2">
      {/* Left information section */}
      <div className="hidden flex-col justify-between border-r border-sidebar-border bg-sidebar/60 p-10 text-sidebar-foreground lg:flex">
        <div>
          <span className="font-semibold text-sidebar-primary">
            Office Inventory Management System
          </span>
        </div>

        <div>
          <h2 className="text-3xl font-semibold leading-tight text-sidebar-primary">
            Every asset, supply and assignment — tracked in one place.
          </h2>

          <p className="mt-3 max-w-md opacity-80">
            Manage stock, issue equipment to staff, log repairs and generate reports for your
            institution.
          </p>
        </div>

        <p className="text-xs opacity-60">© 2026 Institution Inventory Office</p>
      </div>

      {/* Login form */}
      <div className="flex items-center justify-center p-6">
        <form
          className="w-full max-w-md space-y-5 rounded-xl border bg-card/90 p-6 shadow-card sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            signIn(username, password);
          }}
        >
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>

            <p className="text-sm text-muted-foreground">Use your institution account.</p>
          </div>

          <Field id="u" label="Username">
            <Input
              id="u"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError("");
              }}
              autoComplete="username"
            />
          </Field>

          <Field id="p" label="Password" error={error}>
            <Input
              id="p"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              autoComplete="current-password"
            />
          </Field>

          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
