"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  FileText,
  Gem,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Settings,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const navGroups = [
  {
    title: "WORKSPACE",
    links: [
      { label: "Overview & Inventory", href: "/", icon: LayoutDashboard },
    ],
  },
  {
    title: "GEMOLOGY",
    links: [
      { label: "Gemology notebook", href: "/gemology", icon: Sparkles },
      { label: "Gem certificates", href: "/certificates", icon: FileText },
    ],
  },
  {
    title: "BUSINESS",
    links: [
      { label: "Contacts & Ledgers", href: "/contacts", icon: Users },
      { label: "Orders & services", href: "/orders", icon: ClipboardList },
      { label: "Billing & invoices", href: "/billing", icon: FileText },
      { label: "Purchases", href: "/purchases", icon: ArrowDownLeft },
      { label: "Sales", href: "/sales", icon: ArrowUpRight },
      { label: "Cashbook", href: "/cashbook", icon: Wallet },
    ],
  },
  {
    title: "STOCK CONTROL",
    links: [
      { label: "Locations", href: "/locations", icon: MapPin },
      { label: "Stock movements", href: "/stock-movements", icon: Activity },
    ],
  },
  {
    title: "INSIGHTS",
    links: [
      { label: "Reports", href: "/reports", icon: BarChart3 },
      { label: "Activity log", href: "/activity", icon: Boxes },
    ],
  },
];

function pageTitle(pathname: string): string {
  if (pathname === "/") return "Overview & Inventory";
  if (pathname.startsWith("/inventory/")) return "Gem Dossier";
  if (pathname.startsWith("/contacts/")) return "Contact Ledger";
  if (pathname === "/contacts") return "Contacts & Ledgers";
  if (pathname === "/orders") return "Orders & services";
  if (pathname === "/billing") return "Billing & invoices";
  if (pathname === "/purchases") return "Purchases";
  if (pathname === "/sales") return "Sales";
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

  const isPublicRoute = pathname === "/sign-in" || pathname.startsWith("/track/") || pathname.startsWith("/verify/");
  if (isPublicRoute || isPending || !session?.user) {
    return <>{children}</>;
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/inventory/");
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="app-frame">
      <aside className={"sidebar " + (mobileNav ? "sidebar-open" : "")}>
        <div className="sidebar-brand">
          <span className="brand-mark"><Gem size={21} /></span>
          <span><strong>GEMHOUSE</strong><small>INVENTORY MANAGEMENT</small></span>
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
                    <Icon size={17} />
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
            <Settings size={17} />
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
              aria-label="Sign out"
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
            <span className="system-status"><span /> Live workspace</span>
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
