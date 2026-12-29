import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/oims/field";
import { homeFor, store } from "@/lib/inventory";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Office Inventory Management System" },
      { name: "description", content: "Sign in to manage office assets, supplies, issues and repairs." },
      { property: "og:title", content: "Sign in — Office Inventory Management System" },
      { property: "og:description", content: "Sign in to manage office assets, supplies, issues and repairs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

const DEMO: [string, string, string][] = [
  ["Administrator", "admin", "admin123"],
  ["Inventory Officer", "officer", "officer123"],
  ["Employee", "employee", "employee123"],
];

function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function signIn(u: string, p: string) {
    if (!u.trim() || !p) return setError("Enter your username and password");
    const user = store.login(u, p);
    if (!user) return setError("Incorrect username or password");
    navigate({ to: homeFor(user.role), replace: true });
  }

  return (
    <div className="workspace-surface grid min-h-screen grid-cols-[minmax(0,1fr)] text-foreground lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-sidebar-border bg-sidebar/60 p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Package className="size-5" />
          </div>
          <span className="font-semibold text-sidebar-primary">Office Inventory Management System</span>
        </div>
        <div>
          <h2 className="text-3xl font-semibold leading-tight text-sidebar-primary">
            Every asset, supply and assignment — tracked in one place.
          </h2>
          <p className="mt-3 max-w-md opacity-80">
            Manage stock, issue equipment to staff, log repairs and generate reports for your institution.
          </p>
        </div>
        <p className="text-xs opacity-60">© 2026 Institution Inventory Office</p>
      </div>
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
          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Demo accounts</p>
            <div className="grid gap-2">
              {DEMO.map(([label, u, p]) => (
                <Button key={u} type="button" variant="outline" size="sm" className="h-auto flex-col items-start justify-between gap-1 py-2 sm:flex-row sm:items-center" onClick={() => signIn(u, p)}>
                  <span>{label}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {u} / {p}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
