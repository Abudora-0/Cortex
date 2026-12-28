"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { ThemeDots, ModeToggleCompact } from "@/components/theme-switcher";
import { NAV, isActive, type SidebarProps } from "@/components/sidebar";

// The pages students open most get a tab; the rest live under "More".
const TAB_HREFS = ["/", "/semesters", "/gpa", "/schedule"];
const TAB_LABELS: Record<string, string> = { "/": "Home" };

export function MobileNav({
  name,
  initials,
  signOutAction,
}: Omit<SidebarProps, "defaultCollapsed">) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const tabs = NAV.filter((item) => TAB_HREFS.includes(item.href));
  const rest = NAV.filter((item) => !TAB_HREFS.includes(item.href));
  const inMore = rest.some((item) => isActive(pathname, item.href));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const tabClass = (active: boolean) =>
    cn(
      "flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium",
      active ? "text-sidebar-fg" : "text-sidebar-fg/50"
    );
  const pillClass = (active: boolean) =>
    cn("grid h-7 w-12 place-items-center rounded-full", active && "bg-garnet-600 text-white");

  return (
    <div className="lg:hidden">
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-sidebar px-4 text-sidebar-fg">
        <Link href="/" aria-label="Cortex home">
          <Logo />
        </Link>
        <ModeToggleCompact />
      </header>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-black/45 transition-opacity duration-300",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <div
        id="more-sheet"
        inert={!open}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-sidebar px-4 pt-3 text-sidebar-fg shadow-raise transition-transform duration-300 ease-[var(--ease-out-soft)]",
          "pb-[calc(1rem+env(safe-area-inset-bottom))]",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-semibold">More</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="grid size-10 place-items-center rounded-lg text-sidebar-fg/60"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="grid grid-cols-3 gap-2">
          {rest.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl px-1 py-3 text-xs font-medium",
                  active ? "bg-garnet-600 text-white" : "bg-white/[0.05] text-sidebar-fg/80"
                )}
              >
                <Icon size={20} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-white/10 pt-3">
          <ThemeDots />
        </div>

        <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brass-500 font-display text-xs font-bold text-[#1c1917]">
            {initials}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-sidebar-fg/80">{name}</span>
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-white/[0.07] px-3 py-2 text-xs font-medium"
            >
              <LogOut size={14} /> Sign out
            </button>
          </form>
        </div>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-fg"
      >
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href) && !open;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={tabClass(active)}
            >
              <span className={pillClass(active)}>
                <Icon size={18} />
              </span>
              {TAB_LABELS[href] ?? label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="more-sheet"
          className={tabClass(inMore || open)}
        >
          <span className={pillClass(inMore || open)}>
            <Menu size={18} />
          </span>
          More
        </button>
      </nav>
    </div>
  );
}
