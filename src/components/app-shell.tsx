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
  Lock,
  LogOut,
  Package,
  Plus,
  Receipt,
  Settings,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const LAST_ACTIVITY_KEY = "gemhouse_last_activity_at";

const navGroups = [
  {
    title: "BUSINESS OVERVIEW",
    label: "Overview",
    links: [{ label: "Business overview", href: "/", icon: BarChart3 }],
  },
  {
    title: "INVENTORY & CERTIFICATES",
    label: "Inventory & Certificates",
    links: [
      { label: "Stock & Jewellery", href: "/inventory", icon: Boxes },
      { label: "Stock movements", href: "/stock-movements", icon: Activity },
      { label: "Storage locations", href: "/locations", icon: Package },
      { label: "Gem certificates", href: "/certificates", icon: Award },
    ],
  },
  {
    title: "SALES & CUSTOMERS",
    label: "Sales & Customers",
    links: [
      { label: "Product sales", href: "/sales", icon: ArrowUpRight },
      { label: "Invoices & Quotes", href: "/billing", icon: FileText },
      { label: "Job orders", href: "/orders", icon: ClipboardList },
      { label: "Contacts & Ledgers", href: "/contacts", icon: Users },
    ],
  },
  {
    title: "FINANCE & BUSINESS",
    label: "Finance & Business",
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
  if (pathname === "/certificates") return "Gem certificates";
  if (pathname === "/reports") return "Reports";
  if (pathname === "/activity") return "Activity log";
  if (pathname === "/settings") return "Business settings";
  return "Workspace";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [openNavGroup, setOpenNavGroup] = useState<string | null>(null);
  const { data: session, isPending } = authClient.useSession();
  const lockingRef = useRef(false);
  const navigationRef = useRef<HTMLDivElement>(null);

  const isPublicRoute =
    pathname === "/sign-in" ||
    pathname.startsWith("/track/") ||
    pathname.startsWith("/verify/");

  useEffect(() => {
    if (isPublicRoute || isPending || !session?.user) return;

    lockingRef.current = false;
    const now = Date.now();
    try {
      const prev = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || "0");
      if (prev > 0 && now - prev >= IDLE_TIMEOUT_MS) {
        lockingRef.current = true;
        void authClient
          .signOut()
          .catch(() => {})
          .finally(() => window.location.assign("/sign-in?reason=idle"));
        return;
      }
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    } catch {
      // Ignore storage errors.
    }

    let lastWrite = now;
    const markActivity = () => {
      const ts = Date.now();
      if (ts - lastWrite < 5000) return;
      lastWrite = ts;
      try {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
      } catch {
        // Ignore storage errors.
      }
    };

    const lockWorkspace = async () => {
      if (lockingRef.current) return;
      lockingRef.current = true;
      try {
        await authClient.signOut();
      } catch {
        // Proceed to the sign-in lock screen even if sign-out fails.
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
        // Ignore storage errors.
      }
    };

    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"] as const;
    events.forEach((eventName) =>
      window.addEventListener(eventName, markActivity, { passive: true }),
    );
    window.addEventListener("focus", checkIdle);
    document.addEventListener("visibilitychange", checkIdle);

    const timer = window.setInterval(checkIdle, 10000);

    return () => {
      events.forEach((eventName) => window.removeEventListener(eventName, markActivity));
      window.removeEventListener("focus", checkIdle);
      document.removeEventListener("visibilitychange", checkIdle);
      window.clearInterval(timer);
    };
  }, [isPublicRoute, isPending, session?.user]);

  useEffect(() => {
    setOpenNavGroup(null);
  }, [pathname]);

  useEffect(() => {
    if (!openNavGroup) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        navigationRef.current &&
        !navigationRef.current.contains(event.target)
      ) {
        setOpenNavGroup(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenNavGroup(null);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openNavGroup]);

  if (isPublicRoute || isPending || !session?.user) {
    return <>{children}</>;
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/inventory") {
      return pathname === "/inventory" || pathname.startsWith("/inventory/");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="app-frame">
      <div className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <Link href="/" className="app-brand-lockup" aria-label="Disanayake Gem Studio home">
              <span className="brand-mark brand-mark-logo">
                <img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img" />
              </span>
              <span>
                <strong>DISANAYAKE GEM STUDIO</strong>
                <small>GEM &amp; JEWELLERY WORKSPACE</small>
              </span>
            </Link>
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
              <Receipt size={14} /> Quick Bill
            </Link>
            <span
              className="system-status"
              title="Workspace automatically locks after 5 minutes of inactivity"
            >
              <Lock size={11} style={{ color: "#6b1d2f" }} /> Auto-lock 5m
            </span>
            <span className="topbar-avatar" title={session.user.name || "Workspace owner"}>
              {session.user.name?.slice(0, 1).toUpperCase() || "U"}
            </span>
            <button
              className="icon-button topbar-signout"
              aria-label="Lock and sign out"
              title="Lock and sign out"
              onClick={() =>
                authClient.signOut().then(() => window.location.assign("/sign-in"))
              }
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <div className="horizontal-nav-shell" ref={navigationRef}>
          <nav className="horizontal-nav" aria-label="Workspace navigation">
            {navGroups.map((group, index) => {
              const groupIsActive = group.links.some((item) => isActive(item.href));
              const groupIsOpen = openNavGroup === group.title;

              return (
                <div
                  className={
                    "horizontal-nav-group" +
                    (groupIsOpen ? " is-open" : "") +
                    (groupIsActive ? " has-active" : "")
                  }
                  key={group.title}
                >
                  <button
                    type="button"
                    className="horizontal-nav-trigger"
                    aria-expanded={groupIsOpen}
                    aria-controls={"nav-group-menu-" + index}
                    onClick={() =>
                      setOpenNavGroup(groupIsOpen ? null : group.title)
                    }
                  >
                    <span>{group.label}</span>
                    <ChevronDown size={14} />
                  </button>

                  <div
                    className="horizontal-nav-menu"
                    id={"nav-group-menu-" + index}
                    aria-label={group.title}
                  >
                    {group.links.map((item) => {
                      const Icon = item.icon;
                      const itemIsActive = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={
                            "horizontal-nav-link" + (itemIsActive ? " active" : "")
                          }
                          onClick={() => setOpenNavGroup(null)}
                        >
                          <Icon size={16} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <Link
              href="/settings"
              className={
                "horizontal-nav-settings" +
                (isActive("/settings") ? " active" : "")
              }
            >
              <Settings size={15} />
              <span>Settings</span>
            </Link>
          </nav>
        </div>

        {children}
      </div>
    </div>
  );
}
