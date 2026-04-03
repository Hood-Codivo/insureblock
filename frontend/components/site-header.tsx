"use client";

import Link from "next/link";
import type { Route } from "next";
import {
  Shield,
  Vault,
  Activity,
  History,
  ChevronRight,
  type LucideIcon
} from "lucide-react";
import { usePathname } from "next/navigation";
import clsx from "clsx";

import { WalletButton } from "@/components/wallet-button";

const navigation: Array<{ href: Route; label: string; icon: LucideIcon }> = [
  { href: "/", label: "Overview", icon: Shield },
  { href: "/protect", label: "Protect", icon: ChevronRight },
  { href: "/dashboard", label: "Dashboard", icon: Activity },
  { href: "/vault", label: "Vault", icon: Vault },
  { href: "/history", label: "History", icon: History }
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <Link href="/" className="brand-mark">
        <div className="brand-emblem">S</div>
        <div>
          <p className="brand-kicker">Solana Downside Protection</p>
          <h1>ShieldFi</h1>
        </div>
      </Link>

      <nav className="site-nav">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx("nav-link", pathname === item.href && "active")}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="header-actions">
        <WalletButton />
      </div>
    </header>
  );
}
