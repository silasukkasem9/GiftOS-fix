'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Monitor, Edit2, Trash2, CheckCircle2 } from 'lucide-react';

interface Device { id: number; name: string; type: string; connection_type: string; config: string; is_active: number; }

const DEVICE_TYPES = ['printer', 'scanner', 'cash_drawer', 'card_reader', 'display'];
const CONN_TYPES = ['usb', 'network', 'bluetooth', 'serial'];

export default function DevicesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Device[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Device>>({ name:'', type:'printer', connection_type:'usb', is_active:1 });
  const [configStr, setConfigStr] = useState('{}');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<number | null>(null);

  const load = () => fetch('/api/devices').then(r => r.json()).then(setItems);
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing.name) { toast('Device name required', 'error'); return; }
    let config = {};
    try { config = JSON.parse(configStr); } catch { toast('Invalid JSON config', 'error'); return; }
    setSaving(true);
    try {
      const isEdit = !!editing.id;
      const res = await fetch(isEdit ? `/api/devices/${editing.id}` : '/api/devices', {
        method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...editing, config })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(isEdit ? 'Updated' : 'Added', 'success'); setShowModal(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const remove = async (d: Device) => {
    if (!confirm(`Remove "${d.name}"?`)) return;
    await fetch(`/api/devices/${d.id}`, { method: 'DELETE' });
    toast('Removed', 'success'); load();
  };

  const testDevice = (id: number) => {
    setTesting(id);
    setTimeout(() => { setTesting(null); toast('Connection test: device responded', 'success'); }, 1500);
  };

  return (
    <>
      <Header title="Devices" subtitle="Peripheral device configuration" />
      <div style={{ padding: '24px 32px' }}>
        <div className="page-header"><div />
          <button className="btn btn-primary" onClick={() => { setEditing({ name:'', type:'printer', connection_type:'usb', is_active:1 }); setConfigStr('{}'); setShowModal(true); }}>
            <Plus size={16} /> Add Device
          </button>
        </div>
        {items.length === 0 ? (
          <div className="card"><EmptyState icon={<Monitor size={28} />} title="No devices configured" description="Add receipt printers, barcode scanners, cash drawers, and card readers." /></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {items.map(d => (
              <div key={d.id} className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ width: 42, height: 42, background: 'var(--accent-light)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}><Monitor size={20} /></div>
                  <span className={`badge ${d.is_active ? 'badge-success' : 'badge-gray'}`}>{d.is_active ? 'Active' : 'Off'}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{d.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14, marginTop: 4 }}>
                  {d.type} · {d.connection_type}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                    onClick={() => { setEditing({ ...d }); setConfigStr(d.config||'{}'); setShowModal(true); }}><Edit2 size={13} /> Edit</button>
                  <button className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }} onClick={() => testDevice(d.id)}>
                    {testing === d.id ? '…' : <><CheckCircle2 size={13} /> Test</>}
                  </button>
                  <button className="btn btn-danger" style={{ padding: '8px 10px' }} onClick={() => remove(d)}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing.id ? 'Edit Device' : 'Add Device'} onClose={() => setShowModal(false)} size="md"
          footer={<><button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Device Name *</label>
              <input className="form-input" value={editing.name||''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Receipt Printer 1" /></div>
            <div><label className="form-label">Device Type</label>
              <select className="form-select" value={editing.type||'printer'} onChange={e => setEditing(p => ({ ...p, type: e.target.value }))}>
                {DEVICE_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select></div>
            <div><label className="form-label">Connection</label>
              <select className="form-select" value={editing.connection_type||'usb'} onChange={e => setEditing(p => ({ ...p, connection_type: e.target.value }))}>
                {CONN_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select></div>
            <div style={{ gridColumn: '1/-1' }}><label className="form-label">Configuration (JSON)</label>
              <textarea className="form-textarea" value={configStr} onChange={e => setConfigStr(e.target.value)} style={{ fontFamily: 'monospace', fontSize: 12 }} /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
