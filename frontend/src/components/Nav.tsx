"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Browse" },
  { href: "/recommend", label: "Recommend" },
  { href: "/optimizer", label: "Optimize" },
  { href: "/neighborhoods", label: "Neighborhoods" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-10 bg-[var(--color-bg)]/90 backdrop-blur-sm border-b border-[var(--color-border)]"
    >
      <div className="container-x py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <Link
          href="/"
          className="font-[family-name:var(--font-display)] text-xl text-[var(--color-text)] rounded-sm"
        >
          Seoul Companion
        </Link>
        <ul className="flex flex-wrap -mx-1.5 sm:-mx-2.5">
          {LINKS.map((link) => {
            const isActive =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center min-h-11 text-[13px] px-1.5 sm:text-sm sm:px-2.5 rounded-lg transition-colors ${
                    isActive
                      ? "text-[var(--color-accent-cost)] font-semibold"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
