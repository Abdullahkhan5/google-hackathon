'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { fetchWithAuth } from '@/lib/fetch-with-auth';
import {
  PieChart, Pie, Tooltip as ReTooltip, Legend, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
} from 'recharts';

// ── Types ──────────────────────────────────────────────────────────────────────
interface UserInfo { id: string; email: string; phone_number: string | null; phone_verified: boolean }

interface Transaction {
  id: string; item_name: string; amount_pkr: number;
  type: string; category: string; transaction_date: string;
}
interface MonthlyTrend { month: string; income: number; expenses: number }
interface DashboardData {
  total_income: number; total_expenses: number;
  savings: number; savings_pct: number | null;
  categories: Record<string, number>;
  hot_items: {
    most_expensive: { item_name: string; amount_pkr: number; category: string; transaction_date: string } | null;
    most_repeated:  { item_name: string; count: number } | null;
  };
  recent_transactions: Transaction[];
  monthly_trend: MonthlyTrend[];
}

// ── Constants ──────────────────────────────────────────────────────────────────
// All colors are strictly from the Muhassib Khata palette:
// Primary mint #10B981, Primary-dark #059669, Secondary sky #38BDF8,
// Sky-deep #0EA5E9, Warning amber #F59E0B, Neutral stone #78716C
const CAT: Record<string, { label: string; emoji: string; color: string; bg: string }> = {
  grocery:           { label: 'Grocery',       emoji: '🛒', color: '#10B981', bg: 'rgba(16,185,129,.09)' },
  subscriptions:     { label: 'Subscriptions', emoji: '📱', color: '#38BDF8', bg: 'rgba(56,189,248,.09)'  },
  gym:               { label: 'Gym',           emoji: '💪', color: '#059669', bg: 'rgba(5,150,105,.09)'   },
  food:              { label: 'Food',          emoji: '🍽️', color: '#F59E0B', bg: 'rgba(245,158,11,.09)'  },
  personal_shopping: { label: 'Shopping',      emoji: '🛍️', color: '#0EA5E9', bg: 'rgba(14,165,233,.09)'  },
  income:            { label: 'Income',        emoji: '💰', color: '#10B981', bg: 'rgba(16,185,129,.09)'  },
};


// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt     = (n: number) => `PKR ${Math.round(n).toLocaleString('en-PK')}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' });

// ── Sub-components ─────────────────────────────────────────────────────────────
function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: '#FFFFFF', border: '1px solid #E7E5E4', borderRadius: 16,
      padding: 24, boxShadow: '0 1px 3px rgba(28,25,23,.06)', ...style,
    }}>
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 600, fontSize: 20, color: '#1C1917', marginBottom: 20, letterSpacing: '0em', lineHeight: 1.3 }}>
      {children}
    </div>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const m = CAT[category] ?? { label: category, color: '#78716C', bg: 'rgba(120,113,108,.09)' };
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 6,
      background: m.bg, color: m.color,
      fontFamily: 'Manrope, var(--font-manrope, sans-serif)',
      letterSpacing: '0.04em', textTransform: 'uppercase',
    }}>
      {m.label}
    </span>
  );
}

function SummaryCard({ emoji, label, value, sub, accent }: {
  emoji: string; label: string; value: string; sub: string; accent: string;
}) {
  const isMint = accent === '#10B981';
  return (
    <Card style={{
      background: isMint ? 'rgba(16,185,129,.06)' : '#FFFFFF',
      borderColor: isMint ? 'rgba(16,185,129,.30)' : '#E7E5E4',
    }}>
      <div style={{ fontSize: 28, marginBottom: 12, lineHeight: 1 }}>{emoji}</div>
      <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontSize: 11, fontWeight: 700, color: '#A8A29E', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontSize: 28, fontWeight: 800, color: accent, letterSpacing: '-0.01em', lineHeight: 1.15 }}>{value}</div>
      <div style={{ fontFamily: 'Nunito, var(--font-nunito, sans-serif)', fontSize: 13, color: '#78716C', marginTop: 6, lineHeight: 1.5 }}>{sub}</div>
    </Card>
  );
}

// ── Chart helpers ─────────────────────────────────────────────────────────────
const fmtK = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `${(n / 1_000).toFixed(0)}K`
  : String(Math.round(n));

const fmtMonth = (ym: string) => {
  const [y, m] = ym.split('-');
  return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short' });
};

function SpendingDonut({ categories }: { categories: Record<string, number> }) {
  const data = Object.entries(categories)
    .filter(([c]) => c !== 'income' && categories[c] > 0)
    .map(([cat, value]) => ({
      name: CAT[cat]?.label ?? cat,
      value,
      fill: CAT[cat]?.color ?? '#78716C',
    }));

  if (data.length === 0) {
    return <p style={{ color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>No expenses this month.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={data}
          cx="50%" cy="50%"
          innerRadius={68} outerRadius={100}
          dataKey="value"
          paddingAngle={2}
          strokeWidth={0}
        />
        <ReTooltip
          formatter={(value: unknown, name: unknown) => [
            `PKR ${Math.round(Number(value) || 0).toLocaleString('en-PK')}`, String(name ?? ''),
          ]}
          contentStyle={{ borderRadius: 10, border: '1px solid #E7E5E4', fontSize: 13, fontFamily: 'Nunito, sans-serif', color: '#1C1917' }}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 13, fontFamily: 'Nunito, sans-serif', color: '#57534E', paddingTop: 8 }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

function IncomeTrendChart({ trend }: { trend: MonthlyTrend[] }) {
  if (trend.length === 0) {
    return <p style={{ color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>No trend data yet.</p>;
  }

  const formatted = trend.map(t => ({ ...t, label: fmtMonth(t.month) }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={formatted} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 12, fill: '#78716C', fontFamily: 'Nunito, sans-serif' }}
          axisLine={false} tickLine={false}
        />
        <YAxis
          tickFormatter={fmtK}
          tick={{ fontSize: 12, fill: '#78716C', fontFamily: 'Nunito, sans-serif' }}
          axisLine={false} tickLine={false} width={40}
        />
        <ReTooltip
          formatter={(value: unknown, name: unknown) => {
            const n = Math.round(Number(value) || 0).toLocaleString('en-PK');
            const s = String(name ?? '');
            return [`PKR ${n}`, s.charAt(0).toUpperCase() + s.slice(1)];
          }}
          contentStyle={{ borderRadius: 10, border: '1px solid #E7E5E4', fontSize: 13, fontFamily: 'Nunito, sans-serif', color: '#1C1917' }}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          formatter={(value: unknown) => { const s = String(value ?? ''); return s.charAt(0).toUpperCase() + s.slice(1); }}
          wrapperStyle={{ fontSize: 13, fontFamily: 'Nunito, sans-serif', color: '#57534E', paddingTop: 8 }}
        />
        <Line type="monotone" dataKey="income"   stroke="#10B981" strokeWidth={2.5} dot={{ r: 4, fill: '#10B981', strokeWidth: 0 }} activeDot={{ r: 6 }} />
        <Line type="monotone" dataKey="expenses" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 4, fill: '#38BDF8', strokeWidth: 0 }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Dashboard View ─────────────────────────────────────────────────────────────
function DashboardView({ data }: { data: DashboardData | null }) {
  if (!data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>
        Loading your finances…
      </div>
    );
  }

  const maxCat = Math.max(...Object.values(data.categories).filter((_, i) => Object.keys(data.categories)[i] !== 'income'), 1);

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Summary row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 }}>
        <SummaryCard emoji="💰" label="Income"   value={fmt(data.total_income)}   sub="This month" accent="#38BDF8" />
        <SummaryCard emoji="💸" label="Expenses" value={fmt(data.total_expenses)} sub="This month" accent="#78716C" />
        <SummaryCard
          emoji={data.savings >= 0 ? '🎉' : '⚠️'}
          label="Savings"
          value={fmt(data.savings)}
          sub={data.savings_pct !== null ? `${data.savings_pct}% of income` : 'No income recorded'}
          accent={data.savings >= 0 ? '#10B981' : '#EF4444'}
        />
      </div>

      {/* Charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <SectionLabel>Spending Breakdown</SectionLabel>
          <SpendingDonut categories={data.categories} />
        </Card>
        <Card>
          <SectionLabel>Income vs Expenses</SectionLabel>
          <IncomeTrendChart trend={data.monthly_trend} />
        </Card>
      </div>

      {/* Category breakdown */}
      <Card>
        <SectionLabel>Spending by Category</SectionLabel>
        {Object.keys(data.categories).filter(c => c !== 'income').length === 0 ? (
          <p style={{ color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>No expenses recorded this month.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {Object.entries(data.categories)
              .filter(([c]) => c !== 'income')
              .sort(([, a], [, b]) => b - a)
              .map(([cat, total]) => {
                const m   = CAT[cat] ?? { label: cat, emoji: '📦', color: '#78716C', bg: '#F5F5F4' };
                const pct = Math.round((total / maxCat) * 100);
                return (
                  <div key={cat}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#1C1917', fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>{m.emoji} {m.label}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: m.color, fontFamily: 'Source Code Pro, monospace' }}>{fmt(total)}</span>
                    </div>
                    <div style={{ height: 10, borderRadius: 9999, background: '#E7E5E4' }}>
                      <div style={{ height: 10, borderRadius: 9999, background: m.color, width: `${pct}%`, transition: 'width .6s ease' }} />
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </Card>

      {/* Hot items + Recent transactions */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Hot Items */}
        <Card>
          <SectionLabel>🔥 Hot Items</SectionLabel>
          {!data.hot_items.most_expensive ? (
            <p style={{ color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>No data yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              <div style={{ paddingBottom: 20, borderBottom: '1px solid #E7E5E4' }}>
                <div style={{ fontSize: 11, fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 700, color: '#A8A29E', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>Most Expensive</div>
                <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontSize: 18, fontWeight: 700, color: '#1C1917', lineHeight: 1.3 }}>{data.hot_items.most_expensive.item_name}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#78716C', fontFamily: 'Source Code Pro, monospace' }}>{fmt(data.hot_items.most_expensive.amount_pkr)}</span>
                  <CategoryBadge category={data.hot_items.most_expensive.category} />
                </div>
              </div>
              {data.hot_items.most_repeated && (
                <div style={{ paddingTop: 20 }}>
                  <div style={{ fontSize: 11, fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 700, color: '#A8A29E', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>Most Repeated</div>
                  <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontSize: 18, fontWeight: 700, color: '#1C1917', lineHeight: 1.3 }}>{data.hot_items.most_repeated.item_name}</div>
                  <div style={{ fontSize: 14, color: '#78716C', marginTop: 6, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>{data.hot_items.most_repeated.count}× this month</div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Recent Transactions */}
        <Card>
          <SectionLabel>🕐 Recent Transactions</SectionLabel>
          {data.recent_transactions.length === 0 ? (
            <p style={{ color: '#78716C', fontSize: 15, fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>No transactions yet.</p>
          ) : (
            <div>
              {data.recent_transactions.map((tx, i) => (
                <div key={tx.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 0', borderBottom: i < data.recent_transactions.length - 1 ? '1px solid #E7E5E4' : 'none' }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: '#1C1917', fontFamily: 'Nunito, var(--font-nunito, sans-serif)', lineHeight: 1.4 }}>{tx.item_name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5 }}>
                      <CategoryBadge category={tx.category} />
                      <span style={{ fontSize: 12, color: '#A8A29E', fontFamily: 'Nunito, var(--font-nunito, sans-serif)' }}>{fmtDate(tx.transaction_date)}</span>
                    </div>
                  </div>
                  <span style={{ fontSize: 15, fontWeight: 700, color: tx.type === 'income' ? '#10B981' : '#1C1917', fontFamily: 'Source Code Pro, monospace', whiteSpace: 'nowrap', marginLeft: 12 }}>
                    {tx.type === 'income' ? '+' : '−'}{fmt(tx.amount_pkr)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

      </div>
    </main>
  );
}

// ── Connect WhatsApp Banner ────────────────────────────────────────────────────
function ConnectWhatsAppBanner({ onConnected }: { onConnected: () => void }) {
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSave() {
    setError('');
    setSaving(true);
    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone_number: phone }),
    });
    setSaving(false);
    if (res.ok) {
      onConnected();
    } else {
      const j = await res.json() as { error?: string };
      setError(j.error ?? 'Failed to save phone number.');
    }
  }

  return (
    <div style={{
      background: 'rgba(16,185,129,.06)', border: '1px solid rgba(16,185,129,.25)',
      borderRadius: 14, padding: '18px 24px', maxWidth: 960, margin: '20px auto 0',
      display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
    }}>
      <div style={{ fontSize: 28 }}>📱</div>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 700, fontSize: 15, color: '#1C1917' }}>
          Connect your WhatsApp
        </div>
        <div style={{ fontSize: 13, color: '#57534E', fontFamily: 'Nunito, var(--font-nunito, sans-serif)', marginTop: 3 }}>
          Enter your number so you can log expenses by message.
        </div>
        {error && <div style={{ fontSize: 12, color: '#EF4444', marginTop: 4 }}>{error}</div>}
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <input
          ref={inputRef}
          value={phone}
          onChange={e => setPhone(e.target.value)}
          placeholder="+923329860704"
          style={{
            border: '1px solid #D6D3D1', borderRadius: 8, padding: '8px 14px',
            fontSize: 14, fontFamily: 'Source Code Pro, monospace', outline: 'none',
            background: '#FFFFFF', width: 180,
          }}
          onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
        />
        <button
          onClick={handleSave}
          disabled={saving || !phone.trim()}
          style={{
            background: saving || !phone.trim() ? '#A8A29E' : '#10B981',
            color: '#FFFFFF', border: 'none', borderRadius: 8,
            padding: '8px 18px', fontSize: 14, fontWeight: 700,
            fontFamily: 'Manrope, var(--font-manrope, sans-serif)',
            cursor: saving || !phone.trim() ? 'not-allowed' : 'pointer',
            transition: 'background .2s',
          }}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

// ── Root ───────────────────────────────────────────────────────────────────────
export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [user, setUser] = useState<UserInfo | null>(null);

  useEffect(() => {
    fetchWithAuth('/api/dashboard').then(r => r.json()).then(setData);
    fetchWithAuth('/api/user').then(r => r.json()).then(setUser);
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  const month = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div style={{ minHeight: '100vh', background: '#FAFFFE' }}>

      {/* Header */}
      <header style={{ background: '#FFFFFF', borderBottom: '1px solid #E7E5E4', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(16,185,129,.25)' }}>
            <span style={{ color: '#FFFFFF', fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 800, fontSize: 18 }}>₨</span>
          </div>
          <div>
            <div style={{ fontFamily: 'Manrope, var(--font-manrope, sans-serif)', fontWeight: 700, fontSize: 17, color: '#1C1917', letterSpacing: '0.01em' }}>Muhassib Khata</div>
            <div style={{ fontSize: 12, color: '#78716C', fontFamily: 'Nunito, var(--font-nunito, sans-serif)', marginTop: 1 }}>Your money, your peace of mind</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ background: '#F5F5F4', borderRadius: 8, padding: '7px 16px', fontSize: 13, fontWeight: 600, color: '#57534E', fontFamily: 'Manrope, var(--font-manrope, sans-serif)', border: '1px solid #E7E5E4' }}>
            {month}
          </div>
          <button
            onClick={handleLogout}
            style={{
              background: 'transparent', border: '1px solid #E7E5E4', borderRadius: 8,
              padding: '7px 16px', fontSize: 13, fontWeight: 600, color: '#57534E',
              fontFamily: 'Manrope, var(--font-manrope, sans-serif)', cursor: 'pointer',
              transition: 'background .15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = '#F5F5F4')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            Log out
          </button>
        </div>
      </header>

      {/* WhatsApp connect banner — shown only when phone_number is null */}
      {user && user.phone_number === null && (
        <ConnectWhatsAppBanner onConnected={() => setUser(u => u ? { ...u, phone_number: 'linked' } : u)} />
      )}

      <DashboardView data={data} />

    </div>
  );
}
