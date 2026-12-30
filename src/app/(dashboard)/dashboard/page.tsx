'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import {
  TrendingUp, ShoppingBag, Package, Users, ClipboardList,
  AlertTriangle, Gift, Activity, ArrowRight
} from 'lucide-react';
import Link from 'next/link';

interface Metrics {
  totalRevenue: number;
  totalTransactions: number;
  todaySales: number;
  totalProducts: number;
  totalCustomers: number;
  outstandingOrders: number;
  lowStockItems: number;
  pendingWrappingJobs: number;
  salesByDay: { date: string; total: number }[];
  recentOrders: any[];
}

function MetricCard({ icon, label, value, color, href }: {
  icon: React.ReactNode; label: string; value: string | number;
  color: string; href?: string;
}) {
  const content = (
    <div className="metric-card" style={{ cursor: href ? 'pointer' : 'default' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="metric-card-icon" style={{ background: color + '20' }}>
          <span style={{ color }}>{icon}</span>
        </div>
        {href && <ArrowRight size={14} color="var(--text-muted)" />}
      </div>
      <div>
        <div className="metric-value">{value}</div>
        <div className="metric-label">{label}</div>
      </div>
    </div>
  );
  return href ? <Link href={href} style={{ textDecoration: 'none' }}>{content}</Link> : content;
}

function SalesChart({ data }: { data: { date: string; total: number }[] }) {
  const max = Math.max(...data.map(d => d.total), 1);
  return (
    <div className="chart-area">
      <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20 }}>Sales — Last 7 Days</h3>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120 }}>
        {data.map(d => {
          const pct = (d.total / max) * 100;
          const date = new Date(d.date + 'T00:00:00');
          const label = date.toLocaleDateString('th-TH', { weekday: 'short' });
          return (
            <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                {d.total > 0 ? `฿${Math.round(d.total).toLocaleString()}` : ''}
              </div>
              <div style={{
                width: '100%', height: Math.max(4, pct * 1.0),
                background: d.total > 0 ? 'var(--accent)' : 'var(--border)',
                borderRadius: '4px 4px 0 0',
                transition: 'height 0.3s ease'
              }} />
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => { setMetrics(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const fmt = (n: number) => `฿${n.toLocaleString('th-TH', { minimumFractionDigits: 0 })}`;

  const statusColor: Record<string, string> = {
    pending: 'var(--warning)', processing: 'var(--accent)',
    ready: 'var(--success)', completed: 'var(--success)', cancelled: 'var(--danger)'
  };

  return (
    <>
      <Header title="Dashboard" subtitle="Business overview" />
      <div style={{ padding: '24px 32px', flex: 1 }}>
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text-muted)' }}>
            Loading metrics…
          </div>
        ) : !metrics ? (
          <div style={{ color: 'var(--danger)' }}>Failed to load metrics.</div>
        ) : (
          <>
            {/* Metric grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
              <MetricCard icon={<TrendingUp size={20} />} label="Total Revenue" value={fmt(metrics.totalRevenue)} color="#9b7fc9" />
              <MetricCard icon={<ShoppingBag size={20} />} label="Today's Sales" value={fmt(metrics.todaySales)} color="#4caf8a" />
              <MetricCard icon={<Activity size={20} />} label="Total Transactions" value={metrics.totalTransactions} color="#e8a44a" />
              <MetricCard icon={<Package size={20} />} label="Active Products" value={metrics.totalProducts} color="#5b9bd5" href="/products" />
              <MetricCard icon={<Users size={20} />} label="Customers" value={metrics.totalCustomers} color="#e05c5c" href="/customers" />
              <MetricCard icon={<ClipboardList size={20} />} label="Outstanding Orders" value={metrics.outstandingOrders} color="#9b7fc9" href="/orders" />
              <MetricCard icon={<AlertTriangle size={20} />} label="Low Stock Alerts" value={metrics.lowStockItems} color="#e8a44a" href="/inventory" />
              <MetricCard icon={<Gift size={20} />} label="Pending Wrapping" value={metrics.pendingWrappingJobs} color="#4caf8a" href="/wrapping" />
            </div>

            {/* Charts + Recent orders */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <SalesChart data={metrics.salesByDay} />

              {/* Recent orders */}
              <div className="chart-area">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>Recent Orders</h3>
                  <Link href="/orders" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>View all</Link>
                </div>
                {metrics.recentOrders.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 0', fontSize: 14 }}>
                    No orders yet. Start selling at POS.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {metrics.recentOrders.slice(0, 6).map((o: any) => (
                      <div key={o.id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '10px 14px', background: 'var(--background)',
                        borderRadius: 8, fontSize: 13
                      }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{o.order_number}</div>
                          <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            {o.customer_name || 'Walk-in'}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700 }}>{fmt(o.total)}</div>
                          <span style={{ fontSize: 11, color: statusColor[o.status], textTransform: 'capitalize', fontWeight: 500 }}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
