import Header from '@/components/layout/Header';
import { BarChart2 } from 'lucide-react';

export default function ReportsPage() {
  return (
    <>
      <Header title="Reports" subtitle="Business analytics and summaries" />
      <div style={{ padding: '24px 32px' }}>
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon"><BarChart2 size={28} /></div>
            <h3>Reports coming in Phase 2</h3>
            <p>Sales reports, inventory reports, and financial summaries will appear here once you have transaction data.</p>
          </div>
        </div>
      </div>
    </>
  );
}
