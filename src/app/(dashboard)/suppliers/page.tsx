'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Truck, Edit2, Archive, Search } from 'lucide-react';

interface Supplier { id: number; name: string; contact_name?: string; email?: string; phone?: string; address?: string; notes?: string; is_active: number; }

export default function SuppliersPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Supplier>>({});
  const [saving, setSaving] = useState(false);

  const load = () => fetch(`/api/suppliers${search ? `?search=${encodeURIComponent(search)}` : ''}`).then(r => r.json()).then(setItems);
  useEffect(() => { load(); }, [search]);

  const save = async () => {
    if (!editing.name) { toast('Supplier name required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/suppliers/${editing.id}` : '/api/suppliers', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Added', 'success'); setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const archive = async (s: Supplier) => {
    if (!confirm(`Archive supplier "${s.name}"?`)) return;
    await fetch(`/api/suppliers/${s.id}`, { method: 'DELETE' });
    toast('Archived', 'success'); load();
  };

  return (
    <>
      <Header title="Suppliers" subtitle="Vendor contacts and information" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div className="search-bar" style={{ width: 280 }}>
            <Search className="search-icon" size={16} />
            <input className="form-input" placeholder="Search suppliers…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 38 }} />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Supplier</button>
        </div>
        {items.length === 0 ? (
          <div className="card"><EmptyState icon={<Truck size={28} />} title="No suppliers" description="Add supplier records for your vendors."
            action={<button className="btn btn-primary" onClick={() => { setEditing({ name:'', is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Supplier</button>} /></div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Supplier</th><th>Contact</th><th>Email</th><th>Phone</th><th></th></tr></thead>
              <tbody>
                {items.map(s => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td>{s.contact_name || '—'}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{s.email || '—'}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{s.phone || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost" style={{ padding: '5px 10px' }} onClick={() => { setEditing({ ...s }); setShowModal(true); }}><Edit2 size={13} /></button>
                        <button className="btn btn-danger" style={{ padding: '5px 10px' }} onClick={() => archive(s)}><Archive size={13} /></button>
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
        <Modal title={editing.id ? 'Edit Supplier' : 'Add Supplier'} onClose={() => setShowModal(false)} size="md"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Supplier Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="form-label">Contact Person</label>
              <input className="form-input" value={editing.contact_name||''} onChange={e => setEditing(p => ({ ...p, contact_name: e.target.value }))} /></div>
            <div><label className="form-label">Phone</label>
              <input className="form-input" value={editing.phone||''} onChange={e => setEditing(p => ({ ...p, phone: e.target.value }))} /></div>
            <div><label className="form-label">Email</label>
              <input className="form-input" type="email" value={editing.email||''} onChange={e => setEditing(p => ({ ...p, email: e.target.value }))} /></div>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Address</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={editing.address||''} onChange={e => setEditing(p => ({ ...p, address: e.target.value }))} /></div>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Notes</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={editing.notes||''} onChange={e => setEditing(p => ({ ...p, notes: e.target.value }))} /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
