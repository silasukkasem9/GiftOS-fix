'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Search, Package, Edit2, Archive, Copy, ToggleLeft, ToggleRight } from 'lucide-react';

interface Product {
  id: number; name: string; description?: string; sku?: string; barcode?: string;
  category_id?: number; category_name?: string; sell_price: number; cost_price: number;
  track_stock: number; is_active: number; stock_quantity: number;
}
interface Category { id: number; name: string; }

const EMPTY: Partial<Product> = {
  name: '', description: '', sku: '', barcode: '',
  sell_price: 0, cost_price: 0, track_stock: 1, is_active: 1
};

export default function ProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Product>>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch('/api/products?active=all').then(r => r.json()).then(setProducts);
    fetch('/api/categories?active=1').then(r => r.json()).then(setCategories);
  };
  useEffect(load, []);

  const filtered = products.filter(p =>
    !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.includes(search)
  );

  const openNew = () => { setEditing({ ...EMPTY }); setShowModal(true); };
  const openEdit = (p: Product) => { setEditing({ ...p }); setShowModal(true); };

  const save = async () => {
    if (!editing.name) { toast('Product name is required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const url = isEdit ? `/api/products/${editing.id}` : '/api/products';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast(isEdit ? 'Product updated' : 'Product created', 'success');
      setShowModal(false);
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const duplicate = async (p: Product) => {
    const copyName = `${p.name} (Copy)`;
    // Clear id and sku so a new record is created with no SKU conflict
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: copyName,
        description: p.description,
        sku: '',
        barcode: '',
        category_id: p.category_id,
        sell_price: p.sell_price,
        cost_price: p.cost_price,
        track_stock: p.track_stock,
        is_active: 1,
      })
    });
    const data = await res.json();
    if (!res.ok) { toast(data.error, 'error'); return; }
    toast(`Duplicated as "${copyName}"`, 'success');
    load();
  };

  const archive = async (p: Product) => {
    if (!confirm(`Archive "${p.name}"?`)) return;
    const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' });
    const data = await res.json();
    toast(data.archived ? `"${p.name}" archived` : `"${p.name}" deleted`, 'success');
    load();
  };

  return (
    <>
      <Header title="Products" subtitle={`${products.filter(p => p.is_active).length} active products`} />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div className="search-bar" style={{ width: 320 }}>
            <Search className="search-icon" size={16} />
            <input className="form-input" placeholder="Search products…"
              value={search} onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: 38 }} />
          </div>
          <button className="btn btn-primary" onClick={openNew}>
            <Plus size={16} /> Add Product
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Package size={28} />}
              title="No products yet"
              description="Add your first product to start selling at POS."
              action={<button className="btn btn-primary" onClick={openNew}><Plus size={16} /> Add Product</button>}
            />
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Product</th><th>SKU</th><th>Category</th>
                  <th>Sell Price</th><th>Cost</th><th>Stock</th><th>Status</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      {p.description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.description.slice(0, 60)}</div>}
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{p.sku || '—'}</td>
                    <td>{p.category_name || <span style={{ color: 'var(--text-muted)' }}>None</span>}</td>
                    <td style={{ fontWeight: 700 }}>฿{p.sell_price.toLocaleString()}</td>
                    <td style={{ color: 'var(--text-muted)' }}>฿{p.cost_price.toLocaleString()}</td>
                    <td>
                      {p.track_stock ? (
                        <span style={{ color: p.stock_quantity <= 5 ? 'var(--danger)' : 'var(--foreground)' }}>
                          {p.stock_quantity}
                        </span>
                      ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                    </td>
                    <td>
                      <span className={`badge ${p.is_active ? 'badge-success' : 'badge-gray'}`}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost" style={{ padding: '6px 10px' }} onClick={() => openEdit(p)}>
                          <Edit2 size={14} />
                        </button>
                        <button className="btn btn-ghost" style={{ padding: '6px 10px' }} title="Duplicate" onClick={() => duplicate(p)}>
                          <Copy size={14} />
                        </button>
                        <button className="btn btn-danger" style={{ padding: '6px 10px' }} onClick={() => archive(p)}>
                          <Archive size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <Modal
          title={editing.id ? 'Edit Product' : 'Add Product'}
          onClose={() => setShowModal(false)}
          size="lg"
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : editing.id ? 'Update Product' : 'Create Product'}
              </button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ gridColumn: '1/-1' }}>
              <label className="form-label">Product Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Luxury Gift Box" />
            </div>
            <div style={{ gridColumn: '1/-1' }}>
              <label className="form-label">Description</label>
              <textarea className="form-textarea" value={editing.description||''} onChange={e => setEditing(p => ({ ...p, description: e.target.value }))} placeholder="Optional description" />
            </div>
            <div>
              <label className="form-label">SKU</label>
              <input className="form-input" value={editing.sku||''} onChange={e => setEditing(p => ({ ...p, sku: e.target.value }))} placeholder="e.g. GBX-001" />
            </div>
            <div>
              <label className="form-label">Barcode</label>
              <input className="form-input" value={editing.barcode||''} onChange={e => setEditing(p => ({ ...p, barcode: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Selling Price *</label>
              <input className="form-input" type="number" min="0" step="0.01"
                value={editing.sell_price??''} onChange={e => setEditing(p => ({ ...p, sell_price: parseFloat(e.target.value)||0 }))} />
            </div>
            <div>
              <label className="form-label">Cost Price</label>
              <input className="form-input" type="number" min="0" step="0.01"
                value={editing.cost_price??''} onChange={e => setEditing(p => ({ ...p, cost_price: parseFloat(e.target.value)||0 }))} />
            </div>
            <div>
              <label className="form-label">Category</label>
              <select className="form-select" value={editing.category_id||''} onChange={e => setEditing(p => ({ ...p, category_id: e.target.value ? Number(e.target.value) : undefined }))}>
                <option value="">No category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Track Stock</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
                <button onClick={() => setEditing(p => ({ ...p, track_stock: p.track_stock ? 0 : 1 }))}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: editing.track_stock ? 'var(--accent)' : 'var(--text-muted)' }}>
                  {editing.track_stock ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
                <span style={{ fontSize: 13 }}>{editing.track_stock ? 'Yes' : 'No'}</span>
              </div>
            </div>
            {editing.id && (
              <div>
                <label className="form-label">Active</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
                  <button onClick={() => setEditing(p => ({ ...p, is_active: p.is_active ? 0 : 1 }))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: editing.is_active ? 'var(--success)' : 'var(--text-muted)' }}>
                    {editing.is_active ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                  </button>
                  <span style={{ fontSize: 13 }}>{editing.is_active ? 'Active' : 'Inactive'}</span>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
