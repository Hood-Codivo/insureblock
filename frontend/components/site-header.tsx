"use client";

import Link from "next/link";
import type { Route } from "next";
import {
  CandlestickChart,
  Shield,
  Vault,
  Activity,
  History,
  BriefcaseBusiness,
  type LucideIcon
} from "lucide-react";
import { usePathname } from "next/navigation";
import clsx from "clsx";

import { WalletButton } from "@/components/wallet-button";

const navigation: Array<{ href: string; route: Route; label: string; icon: LucideIcon }> = [
  { href: "/", route: "/" as Route, label: "Overview", icon: Shield },
  { href: "/trade", route: "/trade" as Route, label: "Trade", icon: CandlestickChart },
  { href: "/portfolio", route: "/portfolio" as Route, label: "Portfolio", icon: BriefcaseBusiness },
  { href: "/insurance", route: "/insurance" as Route, label: "Insurance", icon: Activity },
  { href: "/vault", route: "/vault" as Route, label: "Vault", icon: Vault },
  { href: "/history", route: "/history" as Route, label: "History", icon: History }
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
              href={item.route}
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
