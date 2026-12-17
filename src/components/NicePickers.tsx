import React, { useEffect, useRef, useState } from 'react'
import { Icon } from './icons'

type Opt = { v: string; l: string }
type SheetState =
  | { kind: 'select'; el: HTMLSelectElement; options: Opt[]; value: string; title: string }
  | { kind: 'date'; el: HTMLInputElement; value: string; title: string }
  | null

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const DAYS_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
const pad = (n: number) => String(n).padStart(2, '0')
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fromISO = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date()
  return isNaN(d.getTime()) ? new Date() : d
}

const CAL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 8h3v3H9v-3Z"/></svg>'

/** 2026-12-17 -> 17/12/2026 (أرقام لاتينية، نفس شكل باقي النظام) */
export const fmtDateAr = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

function fire(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Replaces the phone's native <select> / <input type="date"> popups with in-app sheets that match the design. */
export default function NicePickers() {
  const [sheet, setSheet] = useState<SheetState>(null)
  const [month, setMonth] = useState<Date>(new Date())
  const guard = useRef(0)

  useEffect(() => {
    const openDate = (date: HTMLInputElement) => {
      const dLabel = date.closest('.field')?.querySelector('label')?.textContent?.trim()
      setSheet({ kind: 'date', el: date, value: date.value || toISO(new Date()), title: date.getAttribute('aria-label') || dLabel || 'اختار التاريخ' })
      setMonth(fromISO(date.value || toISO(new Date())))
    }

    const open = (target: HTMLElement) => {
      if (window.innerWidth > 900) return false
      const sel = target.closest('select') as HTMLSelectElement | null
      if (sel && !sel.disabled) {
        const options = Array.from(sel.options).map((o) => ({ v: o.value, l: (o.textContent || '').trim() }))
        const fieldLabel = sel.closest('.field')?.querySelector('label')?.textContent?.trim()
        setSheet({ kind: 'select', el: sel, options, value: sel.value, title: sel.getAttribute('aria-label') || fieldLabel || '' })
        return true
      }
      const date = target.closest('input[type="date"]') as HTMLInputElement | null
      if (date && !date.disabled) { openDate(date); return true }
      return false
    }

    // التاريخ على الموبايل بيظهر كزر بشكل التطبيق، مش خانة التاريخ بتاعة المتصفح
    let decorating = false
    const decorate = () => {
      if (decorating) return
      decorating = true
      try {
        if (window.innerWidth > 900) {
          document.querySelectorAll('input.nice-date-src').forEach((el) => {
            el.classList.remove('nice-date-src')
            const nb = el.nextElementSibling as HTMLElement | null
            if (nb && nb.classList.contains('nice-dateview')) nb.remove()
          })
          return
        }
        document.querySelectorAll('input[type="date"]').forEach((el) => {
          const inp = el as HTMLInputElement
          if (!inp.classList.contains('nice-date-src')) inp.classList.add('nice-date-src')
          let btn = inp.nextElementSibling as HTMLElement | null
          if (!btn || !btn.classList.contains('nice-dateview')) {
            btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'nice-dateview'
            btn.innerHTML = '<span class="nice-dv-text"></span>' + CAL_ICON
            inp.insertAdjacentElement('afterend', btn)
            btn.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); openDate(inp) })
            inp.addEventListener('input', () => decorate())
            inp.addEventListener('change', () => decorate())
          }
          const t = btn.querySelector('.nice-dv-text') as HTMLElement | null
          if (t) {
            const txt = inp.value ? fmtDateAr(inp.value) : 'اختار التاريخ'
            if (t.textContent !== txt) t.textContent = txt
            t.classList.toggle('ph', !inp.value)
          }
        })
      } finally { decorating = false }
    }
    decorate()
    const mo = new MutationObserver(() => decorate())
    mo.observe(document.body, { childList: true, subtree: true })
    const onPointer = (e: Event) => {
      const t = e.target as HTMLElement
      if (!t || !t.closest) return
      if (t.closest('.nice-sheet')) return
      if (open(t)) { e.preventDefault(); e.stopPropagation() }
    }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('mousedown', onPointer, true)
    const onResize = () => decorate()
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('mousedown', onPointer, true)
      window.removeEventListener('resize', onResize)
      mo.disconnect()
    }
  }, [])

  if (!sheet) return null

  const close = () => { guard.current = Date.now(); setSheet(null) }

  const pick = (v: string) => {
    fire(sheet.el, v)
    setSheet(null)
  }

  if (sheet.kind === 'select') {
    return (
      <div className="nice-wrap" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="nice-sheet">
          <div className="nice-grip" />
          <div className="nice-head">
            <b>{sheet.title || 'اختار من القائمة'}</b>
            <button className="btn btn-ico btn-sm" onClick={close} aria-label="إغلاق"><Icon name="close" size={15} /></button>
          </div>
          <div className="nice-list">
            {sheet.options.map((o) => (
              <button key={o.v} className={'nice-opt' + (o.v === sheet.value ? ' on' : '')} onClick={() => pick(o.v)}>
                <span>{o.l || '—'}</span>
                {o.v === sheet.value && <Icon name="check" size={16} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const cur = fromISO(sheet.value)
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const startDow = first.getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: startDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ]
  const quick = (label: string, d: Date) => (
    <button className="chip" onClick={() => { setMonth(d); pick(toISO(d)) }}>{label}</button>
  )

  return (
    <div className="nice-wrap" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="nice-sheet">
        <div className="nice-grip" />
        <div className="nice-head">
          <b>{sheet.title}</b>
          <button className="btn btn-ico btn-sm" onClick={close} aria-label="إغلاق"><Icon name="close" size={15} /></button>
        </div>
        <div className="nice-quick">
          {quick('اليوم', new Date())}
          {quick('أمس', new Date(Date.now() - 86400000))}
          {quick('قبل أسبوع', new Date(Date.now() - 6 * 86400000))}
          {quick('أول الشهر', new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
        </div>
        <div className="cal-head">
          <button className="btn btn-ico btn-sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="chevron" size={15} style={{ transform: 'rotate(180deg)' }} /></button>
          <b>{MONTHS_AR[month.getMonth()]} {month.getFullYear()}</b>
          <button className="btn btn-ico btn-sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="chevron" size={15} /></button>
        </div>
        <div className="cal-grid">
          {DAYS_AR.map((d) => <span key={d} className="cal-dow">{d}</span>)}
          {cells.map((d, i) => d ? (
            <button key={i} className={'cal-day' + (toISO(d) === sheet.value ? ' on' : '')} onClick={() => pick(toISO(d))}>{d.getDate()}</button>
          ) : <span key={i} />)}
        </div>
        <div className="nice-foot">
          <span className="mut" style={{ fontSize: 12 }}>المحدد: {fmtDateAr(toISO(cur))}</span>
          <button className="btn btn-p btn-sm" onClick={close}>تم</button>
        </div>
      </div>
    </div>
  )
}
