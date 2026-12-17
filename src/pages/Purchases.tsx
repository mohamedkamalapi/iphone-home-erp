import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money, money0, num, round2, nowISO, uid, search } from '../lib/format'
import { postPurchase, audit } from '../lib/posting'
import { barcodeSVG, barcodeDigits } from '../lib/barcode'
import { variantName } from '../lib/queries'
import type { Purchase, PurchaseItem } from '../lib/types'

type Line = { variantId: string; qty: number; cost: number }

export default function Purchases() {
  const { db, commit, user, toast, can } = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id || '')
  const [lines, setLines] = useState<Line[]>([])
  const [paidNow, setPaidNow] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [dueDate, setDueDate] = useState('')
  const [note, setNote] = useState('')
  const [attach, setAttach] = useState('')
  const [pickQ, setPickQ] = useState('')
  const [labelsFor, setLabelsFor] = useState<Purchase | null>(null)
  const [detail, setDetail] = useState<Purchase | null>(null)

  const rows = useMemo(() => db.purchases
    .filter((p) => search([p.no, db.suppliers.find((s) => s.id === p.supplierId)?.name, p.note], q))
    .slice().reverse(), [db, q])

  const subtotal = round2(lines.reduce((a, l) => a + l.cost * l.qty, 0))
  const total = round2(subtotal - discount)

  const picks = useMemo(() => db.variants
    .filter((v) => search([variantName(db, v.id), v.barcode], pickQ))
    .slice(0, 30), [db, pickQ])

  const save = () => {
    if (!supplierId) { toast('اختار المورد', 'err'); return }
    if (!lines.length) { toast('ضيف أصناف للفاتورة', 'err'); return }
    const items: PurchaseItem[] = lines.map((l) => {
      const v = db.variants.find((x) => x.id === l.variantId)!
      const prod = db.products.find((p) => p.id === v.productId)!
      return {
        variantId: v.id, productId: v.productId, name: prod.name + (v.label !== 'افتراضي' ? ' · ' + v.label : ''),
        qty: l.qty, cost: l.cost, barcode: v.barcode,
        imeis: prod.trackImei ? Array.from({ length: l.qty }, () => String(350000000000000 + Math.floor(Math.random() * 999999999999))) : undefined,
      }
    })
    const p: Purchase = {
      id: uid('pu'), no: 'PUR-' + String((db.counters.purchase || 0) + 1).padStart(4, '0'), at: nowISO(),
      supplierId, items, subtotal, discount, total, paid: Math.min(paidNow, total),
      dueDate: dueDate || undefined,
      status: paidNow >= total ? 'paid' : paidNow > 0 ? 'partial' : 'credit',
      note, attachment: attach || undefined, branchId: 'b-1', userId: user!.id,
    }
    commit((d) => {
      d.counters.purchase = (d.counters.purchase || 0) + 1
      d.purchases.push(p)
      postPurchase(d, p)
    })
    setOpen(false)
    setLines([]); setPaidNow(0); setDiscount(0); setNote(''); setAttach(''); setDueDate('')
    setLabelsFor(p)
    toast('تم حفظ فاتورة المشتريات ' + p.no)
  }

  const addLine = (variantId: string) => {
    const v = db.variants.find((x) => x.id === variantId)!
    setLines((l) => l.some((x) => x.variantId === variantId) ? l.map((x) => x.variantId === variantId ? { ...x, qty: x.qty + 1 } : x) : [...l, { variantId, qty: 1, cost: v.cost }])
    setPickQ('')
  }

  return (
    <>
      <PageHead title="المشتريات" sub={`${db.purchases.length} فاتورة · مستحق للموردين ${money0(db.suppliers.reduce((a, s) => a + db.purchases.filter((p) => p.supplierId === s.id).reduce((x, p) => x + p.total - p.paid, 0), 0))}`}>
        <input className="inp" style={{ width: 220 }} placeholder="بحث برقم الفاتورة أو المورد" value={q} onChange={(e) => setQ(e.target.value)} />
        {can('purchases', 'c') && <button className="btn btn-p" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> فاتورة مشتريات</button>}
      </PageHead>

      <Card>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>الفاتورة</th><th>المورد</th><th>التاريخ</th><th>القطع</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الاستحقاق</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const sup = db.suppliers.find((s) => s.id === p.supplierId)
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.no}</td>
                    <td>{sup?.name}</td>
                    <td>{fmtDate(p.at)}</td>
                    <td>{num(p.items.reduce((a, i) => a + i.qty, 0))}</td>
                    <td className="num">{money0(p.total)}</td>
                    <td className="num up">{money0(p.paid)}</td>
                    <td className="num down">{money0(p.total - p.paid)}</td>
                    <td>{p.dueDate ? fmtDate(p.dueDate) : '—'}</td>
                    <td><Tag tone={p.status === 'paid' ? 'gr' : p.status === 'partial' ? 'or' : 'rd'}>{p.status === 'paid' ? 'مدفوعة' : p.status === 'partial' ? 'جزئية' : 'آجل'}</Tag></td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-ico btn-sm" title="تفاصيل" onClick={() => setDetail(p)}><Icon name="eye" size={13} /></button>
                        <button className="btn btn-ico btn-sm" title="طباعة باركودات" onClick={() => setLabelsFor(p)}><Icon name="barcode" size={13} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="مفيش فواتير مشتريات" />}
      </Card>

      {open && (
        <Modal title="فاتورة مشتريات جديدة" onClose={() => setOpen(false)} wide footer={
          <>
            <button className="btn btn-p" onClick={save}><Icon name="check" size={15} /> حفظ الفاتورة وتوليد الباركود</button>
            <button className="btn" onClick={() => setOpen(false)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="المورد">
              <select className="sel" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} — آجل {s.terms} يوم</option>)}
              </select>
            </Field>
            <Field label="تاريخ الاستحقاق"><input className="inp" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
            <Field label="المدفوع الآن"><input className="inp num" type="number" value={paidNow} onChange={(e) => setPaidNow(Number(e.target.value))} /></Field>
            <Field label="خصم المورد"><input className="inp num" type="number" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} /></Field>
            <Field label="ملاحظة" full><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} placeholder="توريد أجهزة / إكسسوارات" /></Field>
            <Field label="مرفق (اسم ملف الفاتورة الورقية)" full><input className="inp" value={attach} onChange={(e) => setAttach(e.target.value)} placeholder="invoice-2211.pdf" /></Field>
          </div>

          <div className="hr" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <b style={{ fontSize: 12.5 }}>إضافة أصناف</b>
              <input className="inp" style={{ marginTop: 6 }} placeholder="ابحث عن منتج أو امسح باركود…" value={pickQ} onChange={(e) => setPickQ(e.target.value)} />
              <div style={{ maxHeight: 210, overflow: 'auto', marginTop: 6 }}>
                {picks.map((v) => (
                  <button key={v.id} className="row" style={{ width: '100%', background: 'transparent', border: 0, borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'start' }} onClick={() => addLine(v.id)}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75%' }}>{variantName(db, v.id)}</span>
                    <span className="mut">{money0(v.cost)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <b style={{ fontSize: 12.5 }}>أصناف الفاتورة ({lines.length})</b>
              <div style={{ maxHeight: 250, overflow: 'auto', marginTop: 6 }}>
                {lines.map((l) => (
                  <div key={l.variantId} style={{ display: 'grid', gridTemplateColumns: '1fr 70px 90px auto', gap: 5, marginBottom: 5, alignItems: 'center' }}>
                    <span style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{variantName(db, l.variantId)}</span>
                    <input className="inp num" style={{ height: 30 }} type="number" value={l.qty} onChange={(e) => setLines(lines.map((x) => x.variantId === l.variantId ? { ...x, qty: Number(e.target.value) } : x))} />
                    <input className="inp num" style={{ height: 30 }} type="number" value={l.cost} onChange={(e) => setLines(lines.map((x) => x.variantId === l.variantId ? { ...x, cost: Number(e.target.value) } : x))} />
                    <button className="btn btn-ico btn-sm" onClick={() => setLines(lines.filter((x) => x.variantId !== l.variantId))}><Icon name="close" size={13} /></button>
                  </div>
                ))}
                {!lines.length && <div className="mut" style={{ fontSize: 12 }}>مفيش أصناف — اختار من القائمة</div>}
              </div>
            </div>
          </div>

          <div className="hr" />
          <div className="tot"><span className="mut">الإجمالي الفرعي</span><span className="num">{money0(subtotal)}</span></div>
          <div className="tot"><span className="mut">الخصم</span><span className="num">{money0(discount)}</span></div>
          <div className="tot big"><span>الإجمالي</span><span className="num">{money(total)}</span></div>
          <div className="tot"><span className="mut">المتبقي على المورد</span><span className="num down">{money0(total - Math.min(paidNow, total))}</span></div>
        </Modal>
      )}

      {detail && (
        <Modal title={'فاتورة ' + detail.no} onClose={() => setDetail(null)} wide>
          <div className="row"><span className="mut">المورد</span><span>{db.suppliers.find((s) => s.id === detail.supplierId)?.name}</span></div>
          <div className="row"><span className="mut">التاريخ</span><span>{fmtDate(detail.at)}</span></div>
          <div className="tbl-wrap" style={{ marginTop: 8 }}>
            <table className="tbl">
              <thead><tr><th>الصنف</th><th>كمية</th><th>التكلفة</th><th className="end">الإجمالي</th><th>IMEI</th></tr></thead>
              <tbody>
                {detail.items.map((i, idx) => (
                  <tr key={idx}>
                    <td>{i.name}</td><td>{i.qty}</td><td className="num">{money0(i.cost)}</td>
                    <td className="end num">{money0(i.cost * i.qty)}</td>
                    <td className="mono mut" style={{ fontSize: 10.5 }}>{i.imeis?.slice(0, 2).join(', ')}{(i.imeis?.length || 0) > 2 ? '…' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tot big" style={{ marginTop: 8 }}><span>الإجمالي</span><span>{money(detail.total)}</span></div>
          <div className="tot"><span className="mut">المدفوع</span><span className="up">{money0(detail.paid)}</span></div>
          <div className="tot"><span className="mut">المتبقي</span><span className="down">{money0(detail.total - detail.paid)}</span></div>
        </Modal>
      )}

      {labelsFor && (
        <Modal title="طباعة باركودات المشتريات" onClose={() => setLabelsFor(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={() => window.print()}><Icon name="print" size={15} /> طباعة كل الملصقات</button>
            <button className="btn" onClick={() => setLabelsFor(null)}>إغلاق</button>
          </>
        }>
          <div className="labels">
            {labelsFor.items.flatMap((it) => {
              const v = db.variants.find((x) => x.id === it.variantId)
              return Array.from({ length: it.qty }).map((_, i) => (
                <div className="lbl" key={it.variantId + i}>
                  <div className="shop">{db.settings.storeName} · {db.settings.phone1}</div>
                  <b>{it.name}</b>
                  <div className="pr">{money0(v?.price || 0)}</div>
                  <div dangerouslySetInnerHTML={{ __html: barcodeSVG(it.barcode, { height: 40 }) }} />
                  <div className="mono" style={{ fontSize: 8, textAlign: 'center', color: '#333' }}>{barcodeDigits(it.barcode)}</div>
                </div>
              ))
            })}
          </div>
        </Modal>
      )}
    </>
  )
}
