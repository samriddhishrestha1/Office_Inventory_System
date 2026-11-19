import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Boxes,
  ClipboardList,
  FileBarChart,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  TriangleAlert,
  User,
  Users,
  Wrench,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { canAccess, homeFor, notificationsFor, store, useAppState, useCurrentUser } from "@/lib/inventory";

export const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/categories", label: "Categories", icon: FolderTree },
  { to: "/employees", label: "Employees", icon: Users },
  { to: "/issue-return", label: "Issue & Return", icon: ClipboardList },
  { to: "/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/stock-alerts", label: "Stock Alerts", icon: TriangleAlert },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/my-items", label: "My Items", icon: User },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const isActive = (to: string, path: string) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));

function useLogout() {
  const navigate = useNavigate();
  return () => {
    store.logout();
    navigate({ to: "/login", replace: true });
  };
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const user = useCurrentUser();
  const logout = useLogout();
  const items = NAV.filter((n) => user && canAccess(user.role, n.to));
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
        <div className="grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Package className="size-5" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-sidebar-primary">Office Inventory</div>
          <div className="text-xs opacity-70">Management System</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              isActive(n.to, path) && "bg-sidebar-accent text-sidebar-accent-foreground",
            )}
          >
            <n.icon className="size-4" />
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="size-4" />
          Logout
        </button>
      </div>
    </div>
  );
}

const KIND_TONE: Record<string, string> = {
  "Out of stock": "text-destructive",
  "Critical stock": "text-destructive",
  "Low stock": "text-warning",
  "Overdue return": "text-destructive",
  Maintenance: "text-primary",
};

function NotificationBell({ className }: { className?: string }) {
  const state = useAppState();
  const user = useCurrentUser();
  const navigate = useNavigate();
  const list = notificationsFor(state, user);
  const unread = list.filter((n) => !state.readIds.includes(n.id));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn("relative rounded-lg p-2 hover:bg-muted", className)} aria-label="Notifications">
        <Bell className="size-5" />
        {unread.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
            {unread.length > 99 ? "99+" : unread.length}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] sm:w-96">
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0">
            Notifications {unread.length > 0 && <span className="font-normal text-muted-foreground">({unread.length} unread)</span>}
          </DropdownMenuLabel>
          {unread.length > 0 && (
            <button className="text-xs font-medium text-primary hover:underline" onClick={() => store.markRead(list.map((n) => n.id))}>
              Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator />
        <div className="max-h-96 overflow-y-auto">
          {list.length === 0 && <div className="p-3 text-sm text-muted-foreground">You're all caught up.</div>}
          {list.map((n) => {
            const isUnread = !state.readIds.includes(n.id);
            return (
              <DropdownMenuItem
                key={n.id}
                onClick={() => {
                  store.markRead([n.id]);
                  navigate({ to: n.href });
                }}
                className={cn("flex-col items-start gap-0.5", isUnread && "bg-accent/50")}
              >
                <span className="flex w-full items-center gap-2">
                  <span className={cn("text-xs font-semibold", KIND_TONE[n.kind])}>{n.kind}</span>
                  {isUnread && <span className="ml-auto size-2 rounded-full bg-primary" aria-label="Unread" />}
                </span>
                <span className="text-sm">{n.text}</span>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const user = useCurrentUser();
  const logout = useLogout();
  const isLogin = path === "/login";

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted && !user && !isLogin) navigate({ to: "/login", replace: true });
  }, [mounted, user, isLogin, navigate]);

  if (isLogin) return <>{children}</>;
  if (!mounted || !user) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading…</div>;
  }

  const current = [...NAV].sort((a, b) => b.to.length - a.to.length).find((n) => isActive(n.to, path));
  const allowed = canAccess(user.role, path);
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 print:hidden lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64 border-0 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarNav onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur print:hidden md:px-6">
          <button className="lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">
              Home{current && current.to !== "/" ? ` / ${current.label}` : ""}
            </div>
            <h1 className="truncate text-base font-semibold">{current?.label ?? "Page"}</h1>
          </div>
          {user.role !== "Employee" && (
            <form
              className="ml-auto hidden md:block"
              onSubmit={(e) => {
                e.preventDefault();
                navigate({ to: "/inventory", search: { q: q.trim() || undefined } });
              }}
            >
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search inventory…" className="w-72 pl-9" aria-label="Search inventory" />
              </div>
            </form>
          )}
          <NotificationBell className={user.role === "Employee" ? "ml-auto" : "ml-auto md:ml-0"} />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1 hover:bg-muted">
              <div className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials}</div>
              <div className="hidden text-left leading-tight sm:block">
                <div className="text-sm font-medium">{user.name}</div>
                <div className="text-xs text-muted-foreground">{user.role}</div>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>@{user.username}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate({ to: "/my-items" })}>My profile & items</DropdownMenuItem>
              {user.role === "Administrator" && <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>Settings</DropdownMenuItem>}
              <DropdownMenuItem onClick={logout}>Logout</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="p-4 md:p-6 print:p-0">
          {allowed ? (
            children
          ) : (
            <div className="mx-auto max-w-md rounded-xl border bg-card p-8 text-center shadow-card">
              <ShieldAlert className="mx-auto mb-3 size-10 text-destructive" />
              <h2 className="text-lg font-semibold">Access restricted</h2>
              <p className="mt-1 text-sm text-muted-foreground">Your role ({user.role}) can't open this page.</p>
              <Button className="mt-4" onClick={() => navigate({ to: homeFor(user.role) })}>
                Go to my home
              </Button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
