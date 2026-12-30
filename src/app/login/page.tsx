'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [isSetup, setIsSetup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Check if any users exist
    fetch('/api/auth').then(r => r.json()).then(d => {
      if (d.user) { router.push('/dashboard'); return; }
      // Check setup needed
      fetch('/api/employees').then(r => {
        if (r.status === 401) {
          // Not logged in — check if setup needed by trying to list users
          setIsSetup(false);
        }
      });
      setLoading(false);
    });

    // Check if setup is needed (no users)
    fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'setup_check' }) })
      .then(r => r.json()).then(d => {
        if (d.needed) setIsSetup(true);
        setLoading(false);
      }).catch(() => setLoading(false));
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSubmitting(true);
    try {
      const action = isSetup ? 'setup' : 'login';
      const res = await fetch('/api/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...form })
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      if (isSetup) {
        // Now login
        const lr = await fetch('/api/auth', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', email: form.email, password: form.password })
        });
        if (!lr.ok) { setError('Account created. Please log in.'); setIsSetup(false); return; }
      }
      router.push('/dashboard');
    } catch (e: any) { setError(e.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
      <div style={{ color: 'var(--text-muted)' }}>Loading…</div>
    </div>
  );

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #f5f0ff 0%, #faf9f7 50%, #fff0f5 100%)'
    }}>
      <div style={{ width: '100%', maxWidth: 420, padding: 24 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            width: 64, height: 64, borderRadius: 18, margin: '0 auto 16px',
            background: 'linear-gradient(135deg, #c4b5e0, #9b7fc9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Sparkles size={30} color="white" />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a1612', margin: '0 0 6px' }}>GiftOS</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {isSetup ? 'Set up your store' : 'Sign in to your POS'}
          </p>
        </div>

        <form onSubmit={submit} style={{ background: 'white', borderRadius: 16, padding: 32, boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}>
          {isSetup && (
            <div style={{ marginBottom: 16 }}>
              <label className="form-label">Your Name</label>
              <input className="form-input" placeholder="Store Owner" required
                value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            </div>
          )}
          <div style={{ marginBottom: 16 }}>
            <label className="form-label">Email</label>
            <input className="form-input" type="email" required
              value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
          </div>
          <div style={{ marginBottom: 24 }}>
            <label className="form-label">Password</label>
            <input className="form-input" type="password" required
              value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
          </div>

          {error && (
            <div style={{ background: 'var(--danger-light)', color: 'var(--danger)', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 14, fontSize: 15 }} disabled={submitting}>
            {submitting ? '…' : isSetup ? 'Create Account & Start' : 'Sign In'}
          </button>

          {!isSetup && (
            <div style={{ marginTop: 16, textAlign: 'center' }}>
              <button type="button" onClick={() => setIsSetup(true)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 13 }}>
                First time? Set up your store →
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
