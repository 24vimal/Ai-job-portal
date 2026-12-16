"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness, LayoutDashboard, Search, FileText, Bell,
  Users, BarChart3, Settings, LogOut, Menu, X, Sparkles,
  Building2, ClipboardList, ChevronDown, Star
} from "lucide-react";
import { useApp } from "@/lib/app-context";
import type { Role } from "@/lib/mock-data";

const NAV_ITEMS: Record<Role, { icon: React.ElementType; label: string; href: string }[]> = {
  JOB_SEEKER: [
    { icon: LayoutDashboard, label: "Dashboard",     href: "/dashboard" },
    { icon: Search,          label: "Browse Jobs",   href: "/jobs" },
    { icon: ClipboardList,   label: "Applications",  href: "/applications" },
    { icon: FileText,        label: "My Resume",     href: "/resume" },
    { icon: Star,            label: "Saved Jobs",    href: "/saved" },
    { icon: Settings,        label: "Profile",       href: "/profile" },
  ],
  RECRUITER: [
    { icon: LayoutDashboard, label: "Dashboard",     href: "/dashboard" },
    { icon: BriefcaseBusiness, label: "My Jobs",    href: "/jobs" },
    { icon: Users,           label: "Applicants",    href: "/applicants" },
    { icon: Building2,       label: "Company",       href: "/company" },
    { icon: BarChart3,       label: "Analytics",     href: "/analytics" },
    { icon: Settings,        label: "Settings",      href: "/settings" },
  ],
  ADMIN: [
    { icon: LayoutDashboard, label: "Overview",      href: "/dashboard" },
    { icon: Users,           label: "Users",         href: "/admin/users" },
    { icon: BriefcaseBusiness, label: "Jobs",        href: "/admin/jobs" },
    { icon: Building2,       label: "Companies",     href: "/admin/companies" },
    { icon: BarChart3,       label: "Analytics",     href: "/admin/analytics" },
    { icon: Settings,        label: "Settings",      href: "/admin/settings" },
  ],
};

const ROLE_LABELS: Record<Role, string> = {
  JOB_SEEKER: "Job Seeker",
  RECRUITER: "Recruiter",
  ADMIN: "Administrator",
};

function Initials({ name }: { name: string }) {
  const parts = name.split(" ");
  return <>{parts[0][0]}{parts[1]?.[0]}</>;
}

export function Sidebar() {
  const { user, setUser, logout } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;
  const currentUser = user;
  const navItems = NAV_ITEMS[currentUser.role];

  function NavContent() {
    return (
      <>
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">H</div>
          <span>hirable</span>
          <span style={{ fontSize: 10, fontWeight: 500, background: "var(--green-light)", color: "var(--green)", borderRadius: 99, padding: "2px 8px", marginLeft: "auto" }}>beta</span>
        </div>

        {/* Role badge */}
        <div style={{ padding: "0 8px 12px", marginBottom: 4 }}>
          <div className="badge badge-green" style={{ fontSize: 11 }}>
            <Sparkles size={10} /> {ROLE_LABELS[currentUser.role]}
          </div>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
          {navItems.map(({ icon: Icon, label, href }) => (
            <Link key={href} href={href} onClick={() => setMobileOpen(false)}>
              <button className={`nav-item ${pathname === href || pathname.startsWith(href + "/") ? "active" : ""}`}>
                <Icon size={17} />
                {label}
              </button>
            </Link>
          ))}
        </nav>

        {/* User footer */}
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 9 }}>
            <div className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}><Initials name={currentUser.name} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser.name}</div>
              <div style={{ fontSize: 11, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser.email}</div>
            </div>
          </div>
          <button
            className="nav-item"
            onClick={async () => {
              await logout();
              window.location.href = "/login";
            }}
            style={{ marginTop: 2, width: "100%", textAlign: "left" }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sidebar"><NavContent /></aside>

      {/* Mobile topbar */}
      <div className="topbar" style={{ display: "none" }} id="mobile-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="sidebar-logo-icon">H</div>
          <span style={{ fontWeight: 700 }}>hirable</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex" }}>
          <div style={{ background: "rgba(0,0,0,.4)", flex: 1 }} onClick={() => setMobileOpen(false)} />
          <div style={{ width: 260, background: "var(--white)", padding: "20px 12px", display: "flex", flexDirection: "column", overflow: "auto" }}>
            <NavContent />
          </div>
        </div>
      )}
    </>
  );
}

interface PageShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function PageShell({ title, subtitle, actions, children }: PageShellProps) {
  return (
    <div className="main-content" style={{ minHeight: "100vh" }}>
      <div className="page-header">
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h1>
          {subtitle && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{subtitle}</p>}
        </div>
        {actions && <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>{actions}</div>}
      </div>
      <div style={{ padding: "24px 28px" }}>
        {children}
      </div>
    </div>
  );
}
