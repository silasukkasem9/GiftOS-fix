'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { Save } from 'lucide-react';

interface Settings {
  store_name: string; currency: string; currency_symbol: string;
  timezone: string; language: string; tax_enabled: boolean;
  tax_rate: number; tax_inclusive: boolean;
  receipt_footer: string; receipt_show_logo: boolean;
  low_stock_alert: boolean;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Partial<Settings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(d => { setSettings(d); setLoading(false); });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings)
      });
      if (!res.ok) throw new Error('Failed to save');
      toast('Settings saved', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const set = (key: keyof Settings, value: any) => setSettings(p => ({ ...p, [key]: value }));

  if (loading) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  return (
    <>
      <Header title="Settings" subtitle="Store configuration and preferences" />
      <div style={{ padding: '24px 32px', maxWidth: 760 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* Store */}
          <section className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 18 }}>Store Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1/-1' }}><label className="form-label">Store Name</label>
                <input className="form-input" value={settings.store_name||''} onChange={e => set('store_name', e.target.value)} /></div>
              <div><label className="form-label">Currency</label>
                <select className="form-select" value={settings.currency||'THB'} onChange={e => set('currency', e.target.value)}>
                  <option value="THB">THB — Thai Baht</option>
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="GBP">GBP — British Pound</option>
                  <option value="JPY">JPY — Japanese Yen</option>
                  <option value="SGD">SGD — Singapore Dollar</option>
                </select></div>
              <div><label className="form-label">Currency Symbol</label>
                <input className="form-input" value={settings.currency_symbol||'฿'} onChange={e => set('currency_symbol', e.target.value)} /></div>
              <div><label className="form-label">Timezone</label>
                <select className="form-select" value={settings.timezone||'Asia/Bangkok'} onChange={e => set('timezone', e.target.value)}>
                  <option value="Asia/Bangkok">Asia/Bangkok (UTC+7)</option>
                  <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
                  <option value="Asia/Tokyo">Asia/Tokyo (UTC+9)</option>
                  <option value="UTC">UTC</option>
                </select></div>
              <div><label className="form-label">Language</label>
                <select className="form-select" value={settings.language||'th'} onChange={e => set('language', e.target.value)}>
                  <option value="th">Thai</option>
                  <option value="en">English</option>
                </select></div>
            </div>
          </section>

          {/* Tax */}
          <section className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 18 }}>Tax Configuration</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label className="form-label">Enable Tax</label>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  {[true, false].map(v => (
                    <button key={String(v)} className={`btn ${settings.tax_enabled === v ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ padding: '8px 20px' }} onClick={() => set('tax_enabled', v)}>
                      {v ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
              {settings.tax_enabled && <>
                <div><label className="form-label">Tax Rate (%)</label>
                  <input className="form-input" type="number" min="0" max="100" step="0.5"
                    value={settings.tax_rate||''} onChange={e => set('tax_rate', parseFloat(e.target.value)||0)} /></div>
                <div>
                  <label className="form-label">Price Display</label>
                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    {[true, false].map(v => (
                      <button key={String(v)} className={`btn ${settings.tax_inclusive === v ? 'btn-primary' : 'btn-ghost'}`}
                        style={{ padding: '8px 20px' }} onClick={() => set('tax_inclusive', v)}>
                        {v ? 'Tax Inclusive' : 'Tax Exclusive'}
                      </button>
                    ))}
                  </div>
                </div>
              </>}
            </div>
          </section>

          {/* Receipt */}
          <section className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 18 }}>Receipt Settings</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div><label className="form-label">Receipt Footer Message</label>
                <textarea className="form-textarea" style={{ minHeight: 60 }}
                  value={settings.receipt_footer||''} onChange={e => set('receipt_footer', e.target.value)} /></div>
              <div>
                <label className="form-label">Show Logo on Receipt</label>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  {[true, false].map(v => (
                    <button key={String(v)} className={`btn ${settings.receipt_show_logo === v ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ padding: '8px 20px' }} onClick={() => set('receipt_show_logo', v)}>
                      {v ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" style={{ padding: '12px 28px', fontSize: 15 }} onClick={save} disabled={saving}>
              <Save size={16} /> {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
