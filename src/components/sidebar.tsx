"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  SlidersHorizontal,
  Calculator,
  CalendarDays,
  ClipboardList,
  StickyNote,
  Users,
  FolderOpen,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { MobileNav } from "@/components/mobile-nav";
import { ThemeDots, ModeToggleCompact } from "@/components/theme-switcher";

export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/semesters", label: "Semesters", icon: Library },
  { href: "/gpa", label: "GPA Lab", icon: SlidersHorizontal },
  { href: "/calculator", label: "Calculator", icon: Calculator },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/assignments", label: "Assignments", icon: ClipboardList },
  { href: "/notes", label: "Notes", icon: StickyNote },
  { href: "/faculty", label: "Faculty", icon: Users },
  { href: "/drive", label: "Drive", icon: FolderOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

export interface SidebarProps {
  name: string;
  initials: string;
  signOutAction: () => Promise<void>;
  defaultCollapsed?: boolean;
}

export function Sidebar({
  name,
  initials,
  signOutAction,
  defaultCollapsed = false,
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `cortex-sidebar=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <>
      <MobileNav name={name} initials={initials} signOutAction={signOutAction} />

      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/5 bg-sidebar text-sidebar-fg transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:flex",
          collapsed ? "w-16" : "w-56"
        )}
      >
        <Link
          href="/"
          className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-4"
          aria-label="Cortex home"
        >
          <Logo showWord={!collapsed} />
        </Link>

        <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200",
                  active
                    ? "bg-garnet-600 text-white"
                    : "text-sidebar-fg/55 hover:bg-white/[0.07] hover:text-sidebar-fg",
                  collapsed && "justify-center px-0"
                )}
              >
                <Icon size={18} className="shrink-0" />
                <span className={cn(collapsed && "sr-only")}>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 pb-1">
          <button
            type="button"
            onClick={toggle}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-fg/45 transition-colors duration-200 hover:bg-white/[0.07] hover:text-sidebar-fg",
              collapsed && "justify-center px-0"
            )}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            {collapsed ? null : <span>Collapse</span>}
          </button>
        </div>

        {collapsed ? null : (
          <div className="flex flex-col gap-2.5 border-t border-white/10 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-fg/40">
                Theme
              </span>
              <ModeToggleCompact />
            </div>
            <ThemeDots />
          </div>
        )}

        <div className="border-t border-white/10 p-3">
          <div className={cn("flex items-center gap-2.5", collapsed && "flex-col")}>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-brass-500 font-display text-xs font-bold text-[#1c1917]"
              title={name}
            >
              {initials}
            </span>
            {collapsed ? null : (
              <span className="min-w-0 flex-1 truncate text-xs text-sidebar-fg/70">{name}</span>
            )}
            <form action={signOutAction}>
              <button
                type="submit"
                title="Sign out"
                aria-label="Sign out"
                className="rounded-md p-1.5 text-sidebar-fg/50 transition-colors hover:bg-white/10 hover:text-sidebar-fg"
              >
                <LogOut size={15} />
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
