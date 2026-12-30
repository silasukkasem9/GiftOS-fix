'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import EmptyState from '@/components/ui/EmptyState';
import Modal from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Search, ClipboardList } from 'lucide-react';

interface Order {
  id: number; order_number: string; customer_name?: string;
  status: string; payment_status: string; total: number; created_at: string;
}

const STATUS_OPTIONS = ['', 'pending', 'processing', 'ready', 'completed', 'cancelled'];
const STATUS_LABELS: Record<string, string> = {
  '': 'All', pending: 'Pending', processing: 'Processing',
  ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled'
};
const STATUS_BADGE: Record<string, string> = {
  pending: 'badge-warning', processing: 'badge-purple', ready: 'badge-success',
  completed: 'badge-success', cancelled: 'badge-danger'
};
const PAY_BADGE: Record<string, string> = {
  unpaid: 'badge-danger', paid: 'badge-success', partial: 'badge-warning', refunded: 'badge-gray'
};

export default function OrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<{ order: any; items: any[] } | null>(null);

  const load = () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    fetch(`/api/orders?${params}`).then(r => r.json()).then(setOrders);
  };
  useEffect(load, [status, search]);

  const viewOrder = async (id: number) => {
    const res = await fetch(`/api/orders/${id}`);
    setSelected(await res.json());
  };

  const updateStatus = async (id: number, newStatus: string, payment_status: string) => {
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, payment_status })
    });
    const d = await res.json();
    if (!res.ok) { toast(d.error, 'error'); return; }
    toast('Order updated', 'success');
    load();
    if (selected?.order.id === id) viewOrder(id);
  };

  const fmt = (d: string) => new Date(d).toLocaleDateString('th-TH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <Header title="Orders" subtitle={`${orders.length} orders`} />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="search-bar" style={{ width: 240 }}>
              <Search className="search-icon" size={16} />
              <input className="form-input" placeholder="Order no. or customer…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 38 }} />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {STATUS_OPTIONS.map(s => (
                <button key={s} className={`btn ${status === s ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '8px 14px', fontSize: 13 }}
                  onClick={() => setStatus(s)}>{STATUS_LABELS[s]}</button>
              ))}
            </div>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="card">
            <EmptyState icon={<ClipboardList size={28} />} title="No orders" description="Orders created from POS will appear here." />
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Payment</th><th>Total</th><th>Date</th><th></th></tr></thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td><span style={{ fontWeight: 700 }}>{o.order_number}</span></td>
                    <td>{o.customer_name || <span style={{ color: 'var(--text-muted)' }}>Walk-in</span>}</td>
                    <td><span className={`badge ${STATUS_BADGE[o.status]||'badge-gray'}`}>{o.status}</span></td>
                    <td><span className={`badge ${PAY_BADGE[o.payment_status]||'badge-gray'}`}>{o.payment_status}</span></td>
                    <td style={{ fontWeight: 700 }}>฿{o.total.toLocaleString()}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{fmt(o.created_at)}</td>
                    <td><button className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: 13 }} onClick={() => viewOrder(o.id)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <Modal title={`Order ${selected.order.order_number}`} onClose={() => setSelected(null)} size="md"
          footer={<button className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className={`badge ${STATUS_BADGE[selected.order.status]}`}>{selected.order.status}</span>
              <span className={`badge ${PAY_BADGE[selected.order.payment_status]}`}>{selected.order.payment_status}</span>
            </div>
            <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
              <div><span style={{ color: 'var(--text-muted)' }}>Customer: </span>{selected.order.customer_name || 'Walk-in'}</div>
              <div><span style={{ color: 'var(--text-muted)' }}>Date: </span>{fmt(selected.order.created_at)}</div>
            </div>
            <div className="table-container">
              <table>
                <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                <tbody>
                  {selected.items.map((i: any) => (
                    <tr key={i.id}>
                      <td>{i.name}</td><td>{i.quantity}</td>
                      <td>฿{i.unit_price.toLocaleString()}</td>
                      <td style={{ fontWeight: 700 }}>฿{i.line_total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end', fontSize: 14 }}>
              <div>Subtotal: <strong>฿{selected.order.subtotal.toLocaleString()}</strong></div>
              {selected.order.discount_amount > 0 && <div>Discount: <strong>-฿{selected.order.discount_amount.toLocaleString()}</strong></div>}
              {selected.order.tax_amount > 0 && <div>Tax: <strong>฿{selected.order.tax_amount.toLocaleString()}</strong></div>}
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-dark)' }}>Total: ฿{selected.order.total.toLocaleString()}</div>
            </div>
            {selected.order.status !== 'completed' && selected.order.status !== 'cancelled' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {selected.order.status === 'pending' && <button className="btn btn-secondary" onClick={() => updateStatus(selected.order.id, 'processing', selected.order.payment_status)}>Mark Processing</button>}
                {selected.order.status === 'processing' && <button className="btn btn-secondary" onClick={() => updateStatus(selected.order.id, 'ready', selected.order.payment_status)}>Mark Ready</button>}
                {selected.order.status === 'ready' && <button className="btn btn-primary" onClick={() => updateStatus(selected.order.id, 'completed', 'paid')}>Complete</button>}
                <button className="btn btn-danger" onClick={() => updateStatus(selected.order.id, 'cancelled', selected.order.payment_status)}>Cancel</button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
