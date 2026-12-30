'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, UserCheck, Edit2, ToggleLeft, ToggleRight } from 'lucide-react';

interface Employee { id: number; name: string; email: string; role_name: string; role_display: string; is_active: number; created_at: string; }
interface Role { id: number; name: string; display_name: string; }

export default function EmployeesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Employee> & { password?: string }>({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch('/api/employees').then(r => r.json()).then(setItems);
    // Fetch roles from settings / static list
    setRoles([
      { id: 1, name: 'owner', display_name: 'Owner' },
      { id: 2, name: 'manager', display_name: 'Manager' },
      { id: 3, name: 'cashier', display_name: 'Cashier' },
      { id: 4, name: 'stock_clerk', display_name: 'Stock Clerk' },
    ]);
  };
  useEffect(load, []);

  const save = async () => {
    if (!editing.name || !editing.email) { toast('Name and email required', 'error'); return; }
    if (!editing.id && !editing.password) { toast('Password required for new employees', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/employees/${editing.id}` : '/api/employees', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Employee created', 'success'); setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <>
      <Header title="Employees" subtitle="Staff accounts and roles" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header"><div />
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', email:'', password:'', is_active:1 }); setShowModal(true); }}>
            <Plus size={16} /> Add Employee
          </button>
        </div>
        {items.length === 0 ? (
          <div className="card"><EmptyState icon={<UserCheck size={28} />} title="No employees" description="Add employee accounts to manage POS access." /></div>
        ) : (
          <div className="table-container">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map(e => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 600 }}>{e.name}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{e.email}</td>
                    <td><span className="badge badge-purple">{e.role_display || e.role_name}</span></td>
                    <td><span className={`badge ${e.is_active ? 'badge-success' : 'badge-gray'}`}>{e.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td><button className="btn btn-ghost" style={{ padding: '6px 10px' }} onClick={() => { setEditing({ ...e }); setShowModal(true); }}><Edit2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Employee' : 'Add Employee'} onClose={() => setShowModal(false)} size="md"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div><label className="form-label">Full Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="form-label">Email *</label>
              <input className="form-input" type="email" value={editing.email||''} onChange={e => setEditing(p => ({ ...p, email: e.target.value }))} /></div>
            {!editing.id && (
              <div style={{ gridColumn: '1/-1' }}><label className="form-label">Password *</label>
                <input className="form-input" type="password" value={(editing as any).password||''} onChange={e => setEditing(p => ({ ...p, password: e.target.value }))} /></div>
            )}
            <div><label className="form-label">Role</label>
              <select className="form-select" value={(editing as any).role_id||''} onChange={e => setEditing(p => ({ ...p, role_id: Number(e.target.value) }))}>
                <option value="">Select role</option>
                {roles.map(r => <option key={r.id} value={r.id}>{r.display_name}</option>)}
              </select></div>
            {editing.id && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 20 }}>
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
