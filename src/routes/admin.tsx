import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Briefcase,
  DatabaseBackup,
  ExternalLink,
  FileText,
  HeartHandshake,
  HelpCircle,
  Image,
  Inbox,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Newspaper,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Signpost,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/cms/auth";
import { cn } from "@/lib/utils";
import "../admin.css";

export const Route = createFileRoute("/admin")({
  // The session lives in the browser, so the admin area is rendered client-side only.
  ssr: false,
  head: () => ({
    meta: [{ title: "ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: AdminRoot,
});

type NavItem = { label: string; to: string; icon: LucideIcon };
type NavGroup = { title: string | null; superOnly?: boolean; items: NavItem[] };

const NAV: NavGroup[] = [
  { title: null, items: [{ label: "Dashboard", to: "/admin", icon: LayoutDashboard }] },
  {
    title: "Content",
    items: [
      { label: "Pages", to: "/admin/pages", icon: FileText },
      { label: "Services", to: "/admin/services", icon: Briefcase },
      { label: "FAQs", to: "/admin/faqs", icon: HelpCircle },
      { label: "People", to: "/admin/people", icon: UserRound },
      { label: "CSR", to: "/admin/csr", icon: HeartHandshake },
      { label: "Accreditations", to: "/admin/accreditations", icon: ShieldCheck },
      { label: "News", to: "/admin/news", icon: Newspaper },
    ],
  },
  {
    title: null,
    items: [
      { label: "Enquiries", to: "/admin/enquiries", icon: Inbox },
      { label: "Media", to: "/admin/media", icon: Image },
    ],
  },
  {
    title: "Website",
    superOnly: true,
    items: [
      { label: "SEO", to: "/admin/seo", icon: Search },
      { label: "Redirects", to: "/admin/redirects", icon: Signpost },
      { label: "Coverage", to: "/admin/coverage", icon: Map },
      { label: "Settings", to: "/admin/settings", icon: Settings },
    ],
  },
  {
    title: "System",
    superOnly: true,
    items: [
      { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
      { label: "Backups", to: "/admin/backups", icon: DatabaseBackup },
      { label: "Users", to: "/admin/users", icon: Users },
      { label: "Activity", to: "/admin/activity", icon: Activity },
    ],
  },
];

const PUBLIC_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/reset-password"];

function AdminRoot() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AdminGate />
        <Toaster theme="light" position="top-right" richColors />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function AdminGate() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/+$/, "") });
  const isPublic = PUBLIC_PATHS.includes(pathname);
  const needsLogin = !isPublic && !loading && !user;

  useEffect(() => {
    if (!needsLogin) return;
    const redirect = window.location.pathname + window.location.search;
    void navigate({ to: "/admin/login" as string, search: { redirect } as never, replace: true });
  }, [needsLogin, navigate]);

  if (isPublic)
    return (
      <div className="adm-root">
        <Outlet />
      </div>
    );
  if (loading || !user)
    return (
      <div className="adm-root adm-center" role="status">
        Loading…
      </div>
    );
  if (!profile) {
    return (
      <div className="adm-root adm-center">
        <p>This account has no staff access. Ask a Super Admin to add you.</p>
        <Button onClick={() => void signOut()}>Sign out</Button>
      </div>
    );
  }
  return <Shell pathname={pathname} />;
}

function Sidebar({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { isSuperAdmin } = useAuth();
  return (
    <nav className="adm-nav" aria-label="Admin">
      <div className="adm-brand">
        <Shield aria-hidden /> ESSL Admin
      </div>
      {NAV.filter((g) => isSuperAdmin || !g.superOnly).map((group, i) => (
        <div key={i} className="adm-nav-group">
          {group.title && <p className="adm-nav-title">{group.title}</p>}
          {group.items.map(({ label, to, icon: Icon }) => {
            const active =
              to === "/admin" ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
            return (
              <Link
                key={to}
                to={to as string}
                onClick={onNavigate}
                className={cn("adm-nav-link", active && "adm-active")}
                aria-current={active ? "page" : undefined}
              >
                <Icon aria-hidden /> {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Shell({ pathname }: { pathname: string }) {
  const { user, role, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="adm-root adm-layout">
      <aside className="adm-sidebar">
        <Sidebar pathname={pathname} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="adm-drawer">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Admin navigation</SheetDescription>
          <Sidebar pathname={pathname} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="adm-main">
        <div className="adm-topbar">
          <Button
            variant="ghost"
            size="icon"
            className="adm-menu"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </Button>
          <div className="adm-user">
            <span className="adm-email">{user?.email}</span>
            <span className="adm-badge">{role === "super_admin" ? "Super Admin" : "Editor"}</span>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <a href="/" target="_blank" rel="noreferrer" aria-label="View website">
              <ExternalLink /> <span className="adm-hide-sm">View website</span>
            </a>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            <LogOut /> Sign out
          </Button>
        </div>
        <main className="adm-page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
