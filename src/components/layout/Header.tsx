'use client';

import { Bell, Search } from 'lucide-react';

export default function Header({ title, subtitle, user }: {
  title: string; subtitle?: string; user?: { name: string; role: string }
}) {
  return (
    <header style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '16px 32px', background: 'white', borderBottom: '1px solid var(--border)',
      position: 'sticky', top: 0, zIndex: 10
    }}>
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--foreground)', margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>{subtitle}</p>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button style={{
          width: 36, height: 36, borderRadius: 8, border: '1px solid var(--border)',
          background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--text-muted)'
        }}>
          <Bell size={16} />
        </button>
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'var(--accent-light)', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: 'var(--accent-dark)', fontWeight: 700, fontSize: 14
            }}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{user.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{user.role}</div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
