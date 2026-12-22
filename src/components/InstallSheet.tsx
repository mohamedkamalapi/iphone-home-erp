import React, { useState } from 'react'
import { Icon } from './icons'
import { installSteps, isInAppBrowser } from '../lib/install'

/** always-visible instructions when the browser will not show its own install prompt */
export default function InstallSheet({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const s = installSteps()
  const link = location.origin + location.pathname

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = link
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch {}
      document.body.removeChild(ta)
    }
  }

  return (
    <div className="mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal sm">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>ثبّت التطبيق على شاشتك</h2>
          <button className="btn btn-ico" onClick={onClose} aria-label="إغلاق"><Icon name="close" size={16} /></button>
        </div>

        {isInAppBrowser() && (
          <div className="card" style={{ marginTop: 12, padding: '9px 11px', borderColor: 'rgba(255,159,10,.45)', background: 'rgba(255,159,10,.10)' }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
              <Icon name="alert" size={14} /> إنت فاتح اللينك من جوه تطبيق تاني (واتساب/فيسبوك). اضغط النقط اللي فوق واختار «فتح في Safari» أو «فتح في Chrome» الأول.
            </div>
          </div>
        )}

        <div style={{ marginTop: 14, fontSize: 13.5, lineHeight: 2 }}>
          {s.steps.map((t, i) => (
            <div key={i} style={{ display: 'flex', gap: 9, alignItems: 'flex-start', marginBottom: 4 }}>
              <span style={{ flex: 'none', width: 22, height: 22, borderRadius: 8, background: '#4FA3F2', color: '#fff', fontSize: 12, fontWeight: 800, display: 'grid', placeItems: 'center' }}>{i + 1}</span>
              <span>{t}</span>
            </div>
          ))}
        </div>

        <div className="mut" style={{ fontSize: 11.5, marginTop: 8 }}>{s.note}</div>

        <div className="foot">
          <button className="btn btn-p" onClick={copy}><Icon name={copied ? 'check' : 'download'} size={15} /> {copied ? 'اتنسخ اللينك' : 'انسخ لينك التطبيق'}</button>
          <button className="btn" onClick={onClose}>تمام</button>
        </div>
      </div>
    </div>
  )
}
