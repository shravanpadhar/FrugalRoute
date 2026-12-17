"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Playground" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/benchmark", label: "Benchmark" },
  { href: "/about", label: "About" },
] as const;

export function NavBar() {
  const path = usePathname();
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2">
        <span className="font-bold">FrugalRoute</span>
        <nav aria-label="Main">
          <ul className="flex flex-wrap gap-x-1">
            {LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={path === href ? "page" : undefined}
                  className="flex min-h-11 min-w-11 items-center justify-center px-2 text-sm text-muted aria-[current=page]:font-bold aria-[current=page]:text-text aria-[current=page]:underline aria-[current=page]:underline-offset-8"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
