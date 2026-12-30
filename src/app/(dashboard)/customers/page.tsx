'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Search, Users, Edit2 } from 'lucide-react';

interface Customer { id: number; name: string; email?: string; phone?: string; address?: string; tier_name?: string; points: number; membership_tier_id?: number; is_active: number; }
interface Tier { id: number; name: string; }

export default function CustomersPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Customer[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Customer>>({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch(`/api/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`).then(r => r.json()).then(setItems);
    fetch('/api/membership').then(r => r.json()).then(setTiers);
  };
  useEffect(load, [search]);

  const save = async () => {
    if (!editing.name) { toast('Name required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/customers/${editing.id}` : '/api/customers', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Customer registered', 'success');
      setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <>
      <Header title="Customers" subtitle={`${items.length} customers`} />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div className="search-bar" style={{ width: 300 }}>
            <Search className="search-icon" size={16} />
            <input className="form-input" placeholder="Search customers…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 38 }} />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', is_active:1 }); setShowModal(true); }}>
            <Plus size={16} /> Register Customer
          </button>
        </div>

        {items.length === 0 ? (
          <div className="card">
            <EmptyState icon={<Users size={28} />} title="No customers" description="Register customers to track purchase history and membership."
              action={<button className="btn btn-primary" onClick={() => { setEditing({ name:'', is_active:1 }); setShowModal(true); }}><Plus size={16} /> Register Customer</button>} />
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Name</th><th>Contact</th><th>Membership</th><th>Points</th><th></th></tr></thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.id}>
                    <td><div style={{ fontWeight: 600 }}>{c.name}</div></td>
                    <td>
                      {c.email && <div style={{ fontSize: 12 }}>{c.email}</div>}
                      {c.phone && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.phone}</div>}
                    </td>
                    <td>{c.tier_name ? <span className="badge badge-purple">{c.tier_name}</span> : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>None</span>}</td>
                    <td style={{ fontWeight: 600 }}>{c.points.toLocaleString()}</td>
                    <td><button className="btn btn-ghost" style={{ padding: '6px 10px' }} onClick={() => { setEditing({ ...c }); setShowModal(true); }}><Edit2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Customer' : 'Register Customer'} onClose={() => setShowModal(false)} size="md"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Full Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="form-label">Email</label>
              <input className="form-input" type="email" value={editing.email||''} onChange={e => setEditing(p => ({ ...p, email: e.target.value }))} /></div>
            <div><label className="form-label">Phone</label>
              <input className="form-input" value={editing.phone||''} onChange={e => setEditing(p => ({ ...p, phone: e.target.value }))} /></div>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Address</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={editing.address||''} onChange={e => setEditing(p => ({ ...p, address: e.target.value }))} /></div>
            <div><label className="form-label">Membership Tier</label>
              <select className="form-select" value={editing.membership_tier_id||''} onChange={e => setEditing(p => ({ ...p, membership_tier_id: e.target.value ? Number(e.target.value) : undefined }))}>
                <option value="">No tier</option>
                {tiers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select></div>
          </div>
        </Modal>
      )}
    </>
  );
}
