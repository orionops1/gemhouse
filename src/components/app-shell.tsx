"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  FileText,
  Gem,
  Lock,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const LAST_ACTIVITY_KEY = "gemhouse_last_activity_at";

const navGroups = [
  {
    title: "BUSINESS OVERVIEW",
    links: [
      { label: "Overview", href: "/", icon: BarChart3 },
    ],
  },
  {
    title: "INVENTORY & GEMOLOGY",
    links: [
      { label: "Stock & Jewellery", href: "/inventory", icon: Boxes },
      { label: "Gemology notebook", href: "/gemology", icon: Gem },
      { label: "Stock movements", href: "/stock-movements", icon: Activity },
      { label: "Storage locations", href: "/locations", icon: Package },
      { label: "Gem certificates", href: "/certificates", icon: Award },
    ],
  },
  {
    title: "SALES & CUSTOMERS",
    links: [
      { label: "Product sales", href: "/sales", icon: ArrowUpRight },
      { label: "Invoices & Quotes", href: "/billing", icon: FileText },
      { label: "Job orders", href: "/orders", icon: ClipboardList },
      { label: "Contacts & Ledgers", href: "/contacts", icon: Users },
    ],
  },
  {
    title: "FINANCE & BUSINESS",
    links: [
      { label: "Purchases", href: "/purchases", icon: ArrowDownLeft },
      { label: "Cashbook", href: "/cashbook", icon: Wallet },
      { label: "Reports & Daily PDF", href: "/reports", icon: TrendingUp },
      { label: "Activity log", href: "/activity", icon: ClipboardList },
    ],
  },
];

function pageTitle(pathname: string): string {
  if (pathname === "/") return "Business overview";
  if (pathname === "/inventory") return "Stock & Jewellery";
  if (pathname.startsWith("/inventory/")) return "Item Dossier";
  if (pathname.startsWith("/contacts/")) return "Contact Ledger";
  if (pathname === "/contacts") return "Contacts & Ledgers";
  if (pathname === "/orders") return "Job orders";
  if (pathname === "/billing") return "Invoices & Quotes";
  if (pathname === "/purchases") return "Purchases";
  if (pathname === "/sales") return "Product sales";
  if (pathname === "/cashbook") return "Cashbook";
  if (pathname === "/locations") return "Locations";
  if (pathname === "/stock-movements") return "Stock movements";
  if (pathname === "/gemology") return "Gemology notebook";
  if (pathname === "/certificates") return "Gem certificates";
  if (pathname === "/reports") return "Reports";
  if (pathname === "/activity") return "Activity log";
  if (pathname === "/settings") return "Business settings";
  return "Workspace";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileNav, setMobileNav] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const lockingRef = useRef(false);

  const isPublicRoute = pathname === "/sign-in" || pathname.startsWith("/track/") || pathname.startsWith("/verify/");

  useEffect(() => {
    if (isPublicRoute || isPending || !session?.user) return;

    lockingRef.current = false;
    const now = Date.now();
    try {
      const prev = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || "0");
      if (prev > 0 && now - prev >= IDLE_TIMEOUT_MS) {
        lockingRef.current = true;
        void authClient.signOut().catch(() => {}).finally(() => window.location.assign("/sign-in?reason=idle"));
        return;
      }
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    } catch {
      // ignore storage errors
    }

    let lastWrite = now;
    const markActivity = () => {
      const ts = Date.now();
      if (ts - lastWrite < 5000) return;
      lastWrite = ts;
      try {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
      } catch {
        // ignore storage errors
      }
    };

    const lockWorkspace = async () => {
      if (lockingRef.current) return;
      lockingRef.current = true;
      try {
        await authClient.signOut();
      } catch {
        // proceed to sign-in lock screen even if signOut request fails
      }
      window.location.assign("/sign-in?reason=idle");
    };

    const checkIdle = () => {
      try {
        const stored = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || "0");
        if (stored > 0 && Date.now() - stored >= IDLE_TIMEOUT_MS) {
          void lockWorkspace();
        }
      } catch {
        // ignore
      }
    };

    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"] as const;
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
    window.addEventListener("focus", checkIdle);
    document.addEventListener("visibilitychange", checkIdle);

    const timer = window.setInterval(checkIdle, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      window.removeEventListener("focus", checkIdle);
      document.removeEventListener("visibilitychange", checkIdle);
      window.clearInterval(timer);
    };
  }, [isPublicRoute, isPending, session?.user]);

  if (isPublicRoute || isPending || !session?.user) {
    return <>{children}</>;
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/inventory") return pathname === "/inventory" || pathname.startsWith("/inventory/");
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="app-frame">
      <aside className={"sidebar " + (mobileNav ? "sidebar-open" : "")}>
        <div className="sidebar-brand">
          <span className="brand-mark"><Gem size={21} /></span>
          <span><strong>GEMHOUSE</strong><small>INVENTORY &amp; BILLING</small></span>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <div className="workspace-switcher">
          <span className="workspace-avatar">G</span>
          <span><strong>My workspace</strong><small>Sri Lanka</small></span>
          <ChevronDown size={15} />
        </div>

        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.title}>
              <span className="nav-heading">{group.title}</span>
              {group.links.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={"nav-link " + (isActive(item.href) ? "active" : "")}
                    onClick={() => setMobileNav(false)}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <Link
            href="/settings"
            className={"nav-link " + (isActive("/settings") ? "active" : "")}
            onClick={() => setMobileNav(false)}
          >
            <Settings size={16} />
            <span>Business settings</span>
          </Link>
          <div className="sidebar-user">
            <span className="user-avatar">{session.user.name?.slice(0, 1).toUpperCase() || "U"}</span>
            <span className="user-details">
              <strong>{session.user.name || "Workspace owner"}</strong>
              <small>{session.user.email}</small>
            </span>
            <button
              className="icon-button signout-button"
              aria-label="Lock & sign out"
              title="Lock & sign out"
              onClick={() => authClient.signOut().then(() => window.location.assign("/sign-in"))}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}

      <div className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>Workspace</span>
              <b>/</b>
              <strong>{pageTitle(pathname)}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <Link href="/sales?new=1" className="primary-button topbar-pos-btn">
              <Plus size={14} /> Quick Sale
            </Link>
            <Link href="/billing?new=1" className="secondary-button topbar-pos-btn">
              <Receipt size={14} /> New Bill
            </Link>
            <span className="system-status" title="Workspace automatically locks after 5 minutes of inactivity">
              <Lock size={11} style={{ color: "#6b1d2f" }} /> Auto-lock 5m
            </span>
            <Link href="/settings" className="topbar-help">
              <Settings size={16} /> Business settings
            </Link>
            <span className="topbar-avatar">{session.user.name?.slice(0, 1).toUpperCase() || "U"}</span>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
