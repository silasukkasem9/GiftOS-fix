'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, DollarSign } from 'lucide-react';

interface Expense { id: number; category_name?: string; description: string; amount: number; date: string; }
interface ExpCat { id: number; name: string; }

export default function FinancePage() {
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpCat[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showCatModal, setShowCatModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Expense> & { category_id?: number }>({});
  const [newCat, setNewCat] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch('/api/finance/expenses').then(r => r.json()).then(setExpenses);
    fetch('/api/finance/categories').then(r => r.json()).then(setCategories);
  };
  useEffect(load, []);

  const saveExpense = async () => {
    if (!editing.description || editing.amount == null || !editing.date) {
      toast('Description, amount, and date required', 'error'); return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/finance/expenses', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast('Expense recorded', 'success'); setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const saveCat = async () => {
    if (!newCat) return;
    const res = await fetch('/api/finance/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newCat }) });
    const d = await res.json();
    if (!res.ok) { toast(d.error, 'error'); return; }
    toast('Category created', 'success'); setNewCat(''); setShowCatModal(false); load();
  };

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <>
      <Header title="Finance" subtitle="Expenses and financial records" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header">
          <div className="metric-card" style={{ padding: '14px 20px', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <div style={{ color: 'var(--accent)', background: 'var(--accent-light)', padding: 8, borderRadius: 8 }}><DollarSign size={20} /></div>
            <div><div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Total Expenses</div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>฿{totalExpenses.toLocaleString()}</div></div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setShowCatModal(true)}>Manage Categories</button>
            <button className="btn btn-primary" onClick={() => { setEditing({ date: new Date().toISOString().split('T')[0] }); setShowModal(true); }}>
              <Plus size={16} /> Record Expense
            </button>
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="card"><EmptyState icon={<DollarSign size={28} />} title="No expenses recorded" description="Track business expenses to monitor costs."
            action={<button className="btn btn-primary" onClick={() => { setEditing({ date: new Date().toISOString().split('T')[0] }); setShowModal(true); }}><Plus size={16} /> Record Expense</button>} /></div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th></tr></thead>
              <tbody>
                {expenses.map(e => (
                  <tr key={e.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{e.date}</td>
                    <td style={{ fontWeight: 600 }}>{e.description}</td>
                    <td>{e.category_name ? <span className="badge badge-purple">{e.category_name}</span> : '—'}</td>
                    <td style={{ fontWeight: 700, color: 'var(--danger)' }}>฿{e.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title="Record Expense" onClose={() => setShowModal(false)} size="sm"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={saveExpense} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div><label className="form-label">Date *</label>
              <input className="form-input" type="date" value={editing.date||''} onChange={e => setEditing(p => ({ ...p, date: e.target.value }))} /></div>
            <div><label className="form-label">Description *</label>
              <input className="form-input" value={editing.description||''} onChange={e => setEditing(p => ({ ...p, description: e.target.value }))} /></div>
            <div><label className="form-label">Amount *</label>
              <input className="form-input" type="number" min="0" step="0.01" value={editing.amount||''} onChange={e => setEditing(p => ({ ...p, amount: parseFloat(e.target.value)||0 }))} /></div>
            <div><label className="form-label">Category</label>
              <select className="form-select" value={editing.category_id||''} onChange={e => setEditing(p => ({ ...p, category_id: e.target.value ? Number(e.target.value) : undefined }))}>
                <option value="">No category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></div>
          </div>
        </Modal>
      )}

      {showCatModal && (
        <Modal title="Expense Categories" onClose={() => setShowCatModal(false)} size="sm"
          footer={<button className="btn btn-ghost" onClick={() => setShowCatModal(false)}>Close</button>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="form-input" placeholder="New category name" value={newCat} onChange={e => setNewCat(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveCat()} />
              <button className="btn btn-primary" onClick={saveCat}><Plus size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {categories.map(c => <div key={c.id} style={{ padding: '8px 12px', background: 'var(--background)', borderRadius: 6, fontSize: 14 }}>{c.name}</div>)}
              {categories.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No categories yet</div>}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
