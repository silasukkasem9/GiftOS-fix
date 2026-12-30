import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getMongoDb } from '@/lib/mongo/client';
import Sidebar from '@/components/layout/Sidebar';
import { ToastProvider } from '@/components/ui/Toast';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');

  let storeName = 'GiftOS';
  try {
    const db = await getMongoDb();
    const settings = await db.collection('settings').findOne({ _id: 'global' as any });
    if (settings?.store_name) storeName = settings.store_name;
  } catch {}

  return (
    <ToastProvider>
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--background)' }}>
        <Sidebar storeName={storeName} />
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
