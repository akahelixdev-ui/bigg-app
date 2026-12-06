import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Bell, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { useProfile, useUnreadCount, useUser, STATUS_LABEL, STATUS_TONE, type ProposalStatus } from "@/lib/portal";
import { getWebsiteUrl } from "@/lib/websiteLinks";
import { cn } from "@/lib/utils";

export type NavItem = { to: string; label: string; icon: LucideIcon; exact?: boolean; badge?: number };

export function Shell({ area, nav, notificationsTo, children, switchLink }: {
  area: string; nav: NavItem[]; notificationsTo: string; children: ReactNode; switchLink?: { to: string; label: string } | undefined;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: profile } = useProfile();
  const { data: user } = useUser();
  const { data: unread = 0 } = useUnreadCount();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    if (isSupabaseConfigured()) await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const name = profile?.full_name || user?.email || "Account";
  const isActive = (i: NavItem) => (i.exact ? path === i.to : path === i.to || path.startsWith(i.to + "/"));
  const websiteHref = getWebsiteUrl("/");

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-4">
        <Link to="/portal" className="flex items-baseline gap-2">
          <span className="text-sm font-semibold tracking-[0.18em]">BIGG</span>
          <span className="text-xs text-muted-foreground">{area}</span>
        </Link>
        <button className="md:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>
      </div>
      <nav aria-label={area} className="flex-1 overflow-y-auto px-2 py-2">
        <ul className="space-y-0.5">
          {nav.map((i) => (
            <li key={i.to}>
              <Link
                to={i.to}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                  isActive(i) ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                <i.icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{i.label}</span>
                {!!i.badge && <span className="rounded-full bg-primary px-1.5 text-[10px] font-medium leading-4 text-primary-foreground">{i.badge}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-border p-3">
        {/^https?:\/\//i.test(websiteHref) ? (
          <a href={websiteHref} className="mb-1 block rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground">← Public website</a>
        ) : (
          <Link to="/portal" className="mb-1 block rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground">← Public website</Link>
        )}
        {switchLink && (
          <Link to={switchLink.to} className="mb-2 block rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground">{switchLink.label} →</Link>
        )}
        <div className="flex items-center gap-2.5 px-1">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-medium text-accent-foreground">{name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
          </div>
          <button onClick={signOut} aria-label="Sign out" className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-border bg-secondary/30 md:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-foreground/20" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-border bg-background">{sidebar}</aside>
        </div>
      )}
      <div className="md:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur md:px-8">
          <button className="md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <div className="hidden md:block" />
          <Link to={notificationsTo} className="relative rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
            <Bell className="h-4 w-4" />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />}
          </Link>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: ProposalStatus }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[status])}>{STATUS_LABEL[status]}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-10", className)}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Loading() {
  return <p className="py-10 text-sm text-muted-foreground">Loading…</p>;
}
