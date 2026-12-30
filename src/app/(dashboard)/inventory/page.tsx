'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Search, Boxes, AlertTriangle, Plus, Minus, RotateCcw } from 'lucide-react';

interface InvItem { id: number; product_id: number; product_name: string; product_sku?: string; category_name?: string; quantity: number; low_stock_threshold: number; }

export default function InventoryPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<InvItem[]>([]);
  const [search, setSearch] = useState('');
  const [showLow, setShowLow] = useState(false);
  const [modal, setModal] = useState<{ item: InvItem; type: 'in' | 'out' | 'adjustment' } | null>(null);
  const [adjQty, setAdjQty] = useState(0);
  const [adjNote, setAdjNote] = useState('');
  const [threshold, setThreshold] = useState(5);
  const [saving, setSaving] = useState(false);

  const load = () => {
    const params = new URLSearchParams();
    if (showLow) params.set('low', 'true');
    if (search) params.set('search', search);
    fetch(`/api/inventory?${params}`).then(r => r.json()).then(setItems);
  };
  useEffect(load, [showLow, search]);

  const openModal = (item: InvItem, type: 'in' | 'out' | 'adjustment') => {
    setModal({ item, type });
    setAdjQty(type === 'adjustment' ? item.quantity : 0);
    setAdjNote('');
    setThreshold(item.low_stock_threshold);
  };

  const apply = async () => {
    if (!modal) return;
    setSaving(true);
    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: modal.item.product_id, type: modal.type, quantity: adjQty, note: adjNote, threshold })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(`Stock updated → ${d.new_quantity}`, 'success');
      setModal(null); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const labels = { in: 'Add Stock', out: 'Remove Stock', adjustment: 'Set Quantity' };

  return (
    <>
      <Header title="Inventory" subtitle="Stock levels and adjustments" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div style={{ display: 'flex', gap: 10 }}>
            <div className="search-bar" style={{ width: 280 }}>
              <Search className="search-icon" size={16} />
              <input className="form-input" placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 38 }} />
            </div>
            <button className={`btn ${showLow ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setShowLow(p => !p)}>
              <AlertTriangle size={15} /> Low Stock Only
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="card">
            <EmptyState icon={<Boxes size={28} />} title={showLow ? 'No low stock items' : 'No inventory records'}
              description="Add products to track inventory levels." />
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr>
                <th>Product</th><th>SKU</th><th>Category</th>
                <th>Qty</th><th>Low Stock At</th><th>Status</th><th>Actions</th>
              </tr></thead>
              <tbody>
                {items.map(item => {
                  const isLow = item.quantity <= item.low_stock_threshold;
                  return (
                    <tr key={item.id}>
                      <td><div style={{ fontWeight: 600 }}>{item.product_name}</div></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{item.product_sku || '—'}</td>
                      <td>{item.category_name || '—'}</td>
                      <td><span style={{ fontWeight: 700, color: isLow ? 'var(--danger)' : 'var(--foreground)' }}>{item.quantity}</span></td>
                      <td>{item.low_stock_threshold}</td>
                      <td><span className={`badge ${isLow ? 'badge-danger' : 'badge-success'}`}>{isLow ? 'Low' : 'OK'}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => openModal(item, 'in')}><Plus size={13} /> In</button>
                          <button className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => openModal(item, 'out')}><Minus size={13} /> Out</button>
                          <button className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => openModal(item, 'adjustment')}><RotateCcw size={13} /> Set</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title={`${labels[modal.type]} — ${modal.item.product_name}`} onClose={() => setModal(null)} size="sm"
          footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={apply} disabled={saving}>{saving ? 'Saving…' : 'Apply'}</button></>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">{modal.type === 'adjustment' ? 'New Quantity' : 'Quantity'}</label>
              <input className="form-input" type="number" min="0" value={adjQty} onChange={e => setAdjQty(Number(e.target.value))} />
            </div>
            <div>
              <label className="form-label">Low Stock Threshold</label>
              <input className="form-input" type="number" min="0" value={threshold} onChange={e => setThreshold(Number(e.target.value))} />
            </div>
            <div>
              <label className="form-label">Note (optional)</label>
              <input className="form-input" value={adjNote} onChange={e => setAdjNote(e.target.value)} placeholder="Reason for adjustment" />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
