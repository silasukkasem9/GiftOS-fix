'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Star, Edit2, Trash2 } from 'lucide-react';

interface Tier { id: number; name: string; min_points: number; discount_percent: number; points_per_currency: number; redemption_rate: number; is_active: number; }

export default function MembershipPage() {
  const { toast } = useToast();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Tier>>({ name:'', min_points:0, discount_percent:0, points_per_currency:1, redemption_rate:100, is_active:1 });
  const [saving, setSaving] = useState(false);

  const load = () => fetch('/api/membership').then(r => r.json()).then(setTiers);
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing.name) { toast('Name required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/membership/${editing.id}` : '/api/membership', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Created', 'success'); setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const remove = async (t: Tier) => {
    if (!confirm(`Delete tier "${t.name}"?`)) return;
    const res = await fetch(`/api/membership/${t.id}`, { method: 'DELETE' });
    const d = await res.json();
    if (!res.ok) { toast(d.error, 'error'); return; }
    toast('Deleted', 'success'); load();
  };

  const tierColors = ['#9b7fc9', '#4caf8a', '#e8a44a', '#5b9bd5', '#e05c5c'];

  return (
    <>
      <Header title="Membership" subtitle="Loyalty tiers and rewards" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header"><div /><button className="btn btn-primary" onClick={() => { setEditing({ name:'', min_points:0, discount_percent:0, points_per_currency:1, redemption_rate:100, is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Tier</button></div>
        {tiers.length === 0 ? (
          <div className="card"><EmptyState icon={<Star size={28} />} title="No membership tiers" description="Create tiers to reward loyal customers."
            action={<button className="btn btn-primary" onClick={() => { setEditing({ name:'', min_points:0, discount_percent:0, points_per_currency:1, redemption_rate:100, is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Tier</button>} /></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {tiers.map((t, i) => (
              <div key={t.id} className="card" style={{ padding: 20, borderTop: `3px solid ${tierColors[i % tierColors.length]}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div style={{ fontWeight: 800, fontSize: 17 }}>{t.name}</div>
                  <span className={`badge ${t.is_active ? 'badge-success' : 'badge-gray'}`}>{t.is_active ? 'Active' : 'Off'}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, marginBottom: 16 }}>
                  <div><div style={{ color: 'var(--text-muted)' }}>Min Points</div><div style={{ fontWeight: 700 }}>{t.min_points.toLocaleString()}</div></div>
                  <div><div style={{ color: 'var(--text-muted)' }}>Discount</div><div style={{ fontWeight: 700 }}>{t.discount_percent}%</div></div>
                  <div><div style={{ color: 'var(--text-muted)' }}>Points/฿</div><div style={{ fontWeight: 700 }}>{t.points_per_currency}</div></div>
                  <div><div style={{ color: 'var(--text-muted)' }}>Redeem Rate</div><div style={{ fontWeight: 700 }}>{t.redemption_rate} pts = ฿1</div></div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 13 }} onClick={() => { setEditing({ ...t }); setShowModal(true); }}><Edit2 size={13} /> Edit</button>
                  <button className="btn btn-danger" style={{ padding: '8px 12px' }} onClick={() => remove(t)}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Tier' : 'Add Membership Tier'} onClose={() => setShowModal(false)} size="md"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Tier Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Gold" /></div>
            <div><label className="form-label">Minimum Points</label>
              <input className="form-input" type="number" min="0" value={editing.min_points||0} onChange={e => setEditing(p => ({ ...p, min_points: Number(e.target.value) }))} /></div>
            <div><label className="form-label">Discount %</label>
              <input className="form-input" type="number" min="0" max="100" step="0.5" value={editing.discount_percent||0} onChange={e => setEditing(p => ({ ...p, discount_percent: Number(e.target.value) }))} /></div>
            <div><label className="form-label">Points per ฿1 spent</label>
              <input className="form-input" type="number" min="0" step="0.1" value={editing.points_per_currency||1} onChange={e => setEditing(p => ({ ...p, points_per_currency: Number(e.target.value) }))} /></div>
            <div><label className="form-label">Points to redeem ฿1</label>
              <input className="form-input" type="number" min="1" value={editing.redemption_rate||100} onChange={e => setEditing(p => ({ ...p, redemption_rate: Number(e.target.value) }))} /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
