import React from 'react'

const COLORS = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#5E5CE6', '#FF453A', '#E3C9A8', '#64D2FF', '#FF375F', '#AC8E68']

export function LineChart({ data, height = 190 }: { data: { label: string; sales: number; expenses: number }[]; height?: number }) {
  const W = 720
  const H = height
  const pad = { t: 14, r: 8, b: 22, l: 8 }
  const max = Math.max(1, ...data.map((d) => Math.max(d.sales, d.expenses)))
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i * iw) / (data.length - 1))
  const y = (v: number) => pad.t + ih - (v / max) * ih
  const path = (key: 'sales' | 'expenses') =>
    data.map((d, i) => (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(d[key]).toFixed(1)).join(' ')
  const area = path('sales') + ` L${x(data.length - 1).toFixed(1)} ${pad.t + ih} L${x(0).toFixed(1)} ${pad.t + ih} Z`
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height }}>
      <defs>
        <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0A84FF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#0A84FF" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={pad.l} x2={W - pad.r} y1={pad.t + ih * f} y2={pad.t + ih * f} stroke="rgba(255,255,255,.07)" strokeWidth="1" />
      ))}
      <path d={area} fill="url(#gSales)" />
      <path d={path('sales')} fill="none" stroke="#0A84FF" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path('expenses')} fill="none" stroke="#FF9F0A" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
      {data.map((d, i) => (
        <circle key={i} cx={x(i)} cy={y(d.sales)} r="3" fill="#0A84FF" />
      ))}
      {data.map((d, i) =>
        data.length <= 10 || i % 3 === 0 ? (
          <text key={'t' + i} x={x(i)} y={H - 6} fill="#98989D" fontSize="10" textAnchor="middle">{d.label}</text>
        ) : null
      )}
    </svg>
  )
}

export function Donut({ items, size = 168 }: { items: { name: string; value: number }[]; size?: number }) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1
  const r = 60
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width={size} height={size} viewBox="0 0 160 160">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--s3)" strokeWidth="18" />
        {items.map((it, i) => {
          const frac = it.value / total
          const dash = frac * c
          const el = (
            <circle key={i} cx="80" cy="80" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="18"
              strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)" strokeLinecap="butt" />
          )
          acc += dash
          return el
        })}
        <text x="80" y="78" textAnchor="middle" fill="var(--tx)" fontSize="15" fontWeight="700">
          {total >= 1000 ? Math.round(total / 1000) + 'k' : Math.round(total)}
        </text>
        <text x="80" y="94" textAnchor="middle" fill="#98989D" fontSize="9">إجمالي ج.م</text>
      </svg>
      <div style={{ display: 'grid', gap: 5, flex: 1, minWidth: 150 }}>
        {items.slice(0, 7).map((it, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5 }}>
            <i style={{ width: 9, height: 9, borderRadius: 3, background: COLORS[i % COLORS.length], display: 'inline-block' }} />
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</span>
            <span className="mut">{Math.round((it.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function HBars({ items, unit = 'ج.م' }: { items: { name: string; qty?: number; total?: number }[]; unit?: string }) {
  const max = Math.max(1, ...items.map((i) => i.total || i.qty || 0))
  return (
    <div style={{ display: 'grid', gap: 9 }}>
      {items.map((it, i) => {
        const v = it.total || it.qty || 0
        return (
          <div key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>{it.name}</span>
              <span className="mut">{it.qty != null ? it.qty + ' قطعة' : Math.round(v).toLocaleString('en-US') + ' ' + unit}</span>
            </div>
            <div style={{ height: 7, background: 'var(--s3)', borderRadius: 6 }}>
              <div style={{ width: (v / max) * 100 + '%', height: '100%', borderRadius: 6, background: `linear-gradient(90deg,${COLORS[i % COLORS.length]},${COLORS[(i + 2) % COLORS.length]})` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Heatmap({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours)
  return (
    <div>
      <div className="hm" style={{ gridTemplateColumns: 'repeat(24,1fr)' }}>
        {hours.map((v, i) => (
          <i key={i} title={`${i}:00 — ${Math.round(v).toLocaleString('en-US')}`}
            style={{ background: v <= 0 ? 'var(--s2)' : `rgba(10,132,255,${0.18 + (v / max) * 0.82})`, height: 22, aspectRatio: 'auto' }} />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: 'var(--mut)', marginTop: 4 }}>
        <span>12ص</span><span>6ص</span><span>12م</span><span>6م</span><span>11م</span>
      </div>
    </div>
  )
}

export function Spark({ values, tone = '#30D158' }: { values: number[]; tone?: string }) {
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 60},${18 - (v / max) * 16}`).join(' ')
  return (
    <svg width="60" height="20" viewBox="0 0 60 20">
      <polyline points={pts} fill="none" stroke={tone} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
