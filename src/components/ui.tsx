import React, { useEffect } from 'react'
import { Icon } from './icons'

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="top">
      <div>
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      <div className="actions no-print">{children}</div>
    </div>
  )
}

export function Card({ title, extra, children, className = '', style }: { title?: React.ReactNode; extra?: React.ReactNode; children?: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={'card ' + className} style={style}>
      {(title || extra) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          {typeof title === 'string' ? <h3 style={{ margin: 0 }}>{title}</h3> : title}
          {extra}
        </div>
      )}
      {children}
    </div>
  )
}

export function Kpi({ label, value, delta, tone = '', icon }: { label: string; value: React.ReactNode; delta?: React.ReactNode; tone?: string; icon?: string }) {
  return (
    <div className="card kpi">
      <small>{label}</small>
      <b className={tone}>{value}</b>
      {delta != null && <div className="d mut" style={{ marginTop: 2 }}>{delta}</div>}
      {icon && <div className="spark"><Icon name={icon} size={22} /></div>}
    </div>
  )
}

export function HeroKpi({ label, value, tone = 'bl', icon, tiles }: {
  label: string; value: React.ReactNode; tone?: 'bl' | 'gr' | 'rd'; icon?: string;
  tiles?: { k: string; v: React.ReactNode }[]
}) {
  return (
    <div className={'card kpi hero ' + tone}>
      <small>{label}</small>
      <b>{value}</b>
      {tiles && tiles.length > 0 && (
        <div className="hero-tiles">
          {tiles.map((t, i) => <span key={i}><i>{t.k}</i><em>{t.v}</em></span>)}
        </div>
      )}
      {icon && <div className="spark"><Icon name={icon} size={22} /></div>}
    </div>
  )
}

export function Empty({ icon = 'info', title, hint, action }: { icon?: string; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} />
      <b>{title}</b>
      {hint && <span style={{ fontSize: 12 }}>{hint}</span>}
      {action}
    </div>
  )
}

export function Modal({ title, children, onClose, footer, wide }: { title: string; children: React.ReactNode; onClose: () => void; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'modal ' + (wide ? '' : 'sm')}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2>{title}</h2>
          <button className="btn btn-ico no-print" onClick={onClose} aria-label="إغلاق"><Icon name="close" size={16} /></button>
        </div>
        {children}
        {footer && <div className="foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, error, children, full }: { label: string; error?: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={'field ' + (full ? 'full' : '')}>
      <label>{label}</label>
      {children}
      {error && <span className="err">{error}</span>}
    </div>
  )
}

export function Tag({ tone = '', children }: { tone?: string; children: React.ReactNode }) {
  return <span className={'tag ' + tone}>{children}</span>
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  )
}

export function Bar({ value, tone = 'var(--bl)' }: { value: number; tone?: string }) {
  return (
    <div style={{ height: 6, borderRadius: 6, background: 'var(--s3)', overflow: 'hidden' }}>
      <div style={{ width: Math.max(0, Math.min(100, value)) + '%', height: '100%', background: tone, borderRadius: 6 }} />
    </div>
  )
}

export function Toasts({ items }: { items: { id: number; kind: string; text: string }[] }) {
  return (
    <div className="toasts no-print">
      {items.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.text}</div>)}
    </div>
  )
}

export function SkeletonRows({ n = 5 }: { n?: number }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {Array.from({ length: n }).map((_, i) => <div key={i} className="skel" style={{ width: 100 - i * 7 + '%' }} />)}
    </div>
  )
}
