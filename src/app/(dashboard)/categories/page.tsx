'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Tag, Edit2, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface Category { id: number; name: string; description?: string; is_active: number; product_count: number; }

export default function CategoriesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Category[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Category>>({ name: '', description: '', is_active: 1 });
  const [saving, setSaving] = useState(false);

  const load = () => fetch('/api/categories?active=all').then(r => r.json()).then(setItems);
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing.name) { toast('Name required', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const url = isEdit ? `/api/categories/${editing.id}` : '/api/categories';
      const res = await fetch(url, { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Created', 'success');
      setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const remove = async (c: Category) => {
    if (!confirm(`Delete "${c.name}"?`)) return;
    const res = await fetch(`/api/categories/${c.id}`, { method: 'DELETE' });
    const d = await res.json();
    if (!res.ok) { toast(d.error, 'error'); return; }
    toast('Deleted', 'success'); load();
  };

  return (
    <>
      <Header title="Categories" subtitle={`${items.length} categories`} />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div />
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', description:'', is_active:1 }); setShowModal(true); }}>
            <Plus size={16} /> Add Category
          </button>
        </div>
        {items.length === 0 ? (
          <div className="card">
            <EmptyState icon={<Tag size={28} />} title="No categories" description="Create categories to organize your products."
              action={<button className="btn btn-primary" onClick={() => { setEditing({ name:'', is_active:1 }); setShowModal(true); }}><Plus size={16} /> Add Category</button>} />
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
            {items.map(c => (
              <div key={c.id} className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10, background: 'var(--accent-light)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)'
                  }}><Tag size={20} /></div>
                  <span className={`badge ${c.is_active ? 'badge-success' : 'badge-gray'}`}>
                    {c.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{c.name}</div>
                {c.description && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>{c.description}</div>}
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>{c.product_count} products</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}
                    onClick={() => { setEditing({ ...c }); setShowModal(true); }}><Edit2 size={13} /> Edit</button>
                  <button className="btn btn-danger" style={{ padding: '8px 12px' }} onClick={() => remove(c)}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Category' : 'Add Category'} onClose={() => setShowModal(false)} size="sm"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div><label className="form-label">Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="form-label">Description</label>
              <textarea className="form-textarea" value={editing.description||''} onChange={e => setEditing(p => ({ ...p, description: e.target.value }))} /></div>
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
