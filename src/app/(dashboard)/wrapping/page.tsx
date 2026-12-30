'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Gift, Edit2, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface WPackage { id: number; name: string; description?: string; price: number; is_active: number; }

export default function WrappingPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<WPackage[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<WPackage>>({ name: '', description: '', price: 0, is_active: 1 });
  const [saving, setSaving] = useState(false);

  const load = () => fetch('/api/wrapping').then(r => r.json()).then(setItems);
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing.name) { toast('Name required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/wrapping/${editing.id}` : '/api/wrapping', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Created', 'success');
      setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const remove = async (p: WPackage) => {
    if (!confirm(`Remove "${p.name}"?`)) return;
    const res = await fetch(`/api/wrapping/${p.id}`, { method: 'DELETE' });
    const d = await res.json();
    toast(d.archived ? 'Archived' : 'Deleted', 'success'); load();
  };

  return (
    <>
      <Header title="Gift Wrapping" subtitle="Packages and service pricing" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div />
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', price:0, is_active:1 }); setShowModal(true); }}>
            <Plus size={16} /> Add Package
          </button>
        </div>

        {items.length === 0 ? (
          <div className="card">
            <EmptyState icon={<Gift size={28} />} title="No wrapping packages" description="Create wrapping packages to offer as a service at checkout."
              action={<button className="btn btn-primary" onClick={() => { setEditing({ name:'', price:0, is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Package</button>} />
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {items.map(p => (
              <div key={p.id} className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: '#fdf0fb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Gift size={22} color="#c97fc9" />
                  </div>
                  <span className={`badge ${p.is_active ? 'badge-success' : 'badge-gray'}`}>{p.is_active ? 'Active' : 'Inactive'}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{p.name}</div>
                {p.description && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>{p.description}</div>}
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-dark)', marginBottom: 14 }}>฿{p.price.toLocaleString()}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}
                    onClick={() => { setEditing({ ...p }); setShowModal(true); }}><Edit2 size={13} /> Edit</button>
                  <button className="btn btn-danger" style={{ padding: '8px 12px' }} onClick={() => remove(p)}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Package' : 'Add Wrapping Package'} onClose={() => setShowModal(false)} size="sm"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div><label className="form-label">Package Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Premium Ribbon" /></div>
            <div><label className="form-label">Description</label>
              <textarea className="form-textarea" value={editing.description||''} onChange={e => setEditing(p => ({ ...p, description: e.target.value }))} /></div>
            <div><label className="form-label">Service Price *</label>
              <input className="form-input" type="number" min="0" step="0.01" value={editing.price||''} onChange={e => setEditing(p => ({ ...p, price: parseFloat(e.target.value)||0 }))} /></div>
            {editing.id && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button onClick={() => setEditing(p => ({ ...p, is_active: p.is_active ? 0 : 1 }))}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: editing.is_active ? 'var(--success)' : 'var(--text-muted)' }}>
                  {editing.is_active ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
                <span style={{ fontSize: 13 }}>{editing.is_active ? 'Active' : 'Inactive'}</span>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
