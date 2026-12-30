'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, ShoppingCart, Package, Tag, Boxes,
  Gift, ClipboardList, Users, Star, UserCheck, Truck,
  DollarSign, BarChart2, Monitor, Settings, LogOut, Sparkles
} from 'lucide-react';

const NAV = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'POS', href: '/pos', icon: ShoppingCart },
  { label: 'Products', href: '/products', icon: Package },
  { label: 'Categories', href: '/categories', icon: Tag },
  { label: 'Inventory', href: '/inventory', icon: Boxes },
  { label: 'Gift Wrapping', href: '/wrapping', icon: Gift },
  { label: 'Orders', href: '/orders', icon: ClipboardList },
  { label: 'Customers', href: '/customers', icon: Users },
  { label: 'Membership', href: '/membership', icon: Star },
  { label: 'Employees', href: '/employees', icon: UserCheck },
  { label: 'Suppliers', href: '/suppliers', icon: Truck },
  { label: 'Finance', href: '/finance', icon: DollarSign },
  { label: 'Reports', href: '/reports', icon: BarChart2 },
  { label: 'Devices', href: '/devices', icon: Monitor },
  { label: 'Settings', href: '/settings', icon: Settings },
];

async function handleLogout() {
  await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
  window.location.href = '/login';
}

export default function Sidebar({ storeName }: { storeName?: string }) {
  const pathname = usePathname();

  return (
    <aside style={{
      width: 240, minHeight: '100vh', background: 'var(--sidebar-bg)',
      display: 'flex', flexDirection: 'column', flexShrink: 0
    }}>
      {/* Logo */}
      <div style={{ padding: '24px 20px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #c4b5e0, #9b7fc9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Sparkles size={18} color="white" />
          </div>
          <div>
            <div style={{ color: 'white', fontWeight: 700, fontSize: 15, lineHeight: 1.2 }}>
              {storeName || 'GiftOS'}
            </div>
            <div style={{ color: 'var(--sidebar-muted)', fontSize: 11 }}>POS System</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '12px 10px', overflowY: 'auto' }}>
        {NAV.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link key={href} href={href} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '9px 12px', borderRadius: 8, marginBottom: 2,
              color: active ? 'var(--sidebar-active)' : 'var(--sidebar-text)',
              background: active ? 'var(--sidebar-active-bg)' : 'transparent',
              textDecoration: 'none', fontSize: 14, fontWeight: active ? 600 : 400,
              transition: 'all 0.15s ease'
            }}>
              <Icon size={17} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div style={{ padding: '12px 10px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <button onClick={handleLogout} style={{
          display: 'flex', alignItems: 'center', gap: 10,
          width: '100%', padding: '9px 12px', borderRadius: 8,
          color: 'var(--sidebar-muted)', background: 'transparent',
          border: 'none', cursor: 'pointer', fontSize: 14,
          transition: 'all 0.15s ease'
        }}>
          <LogOut size={17} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
