import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDT, money0, num, nowISO, uid, search, round2 } from '../lib/format'
import { inventoryValue, variantName } from '../lib/queries'
import { audit } from '../lib/posting'
import { exportCSV } from '../lib/export'

const TYPE_LABEL: Record<string, string> = {
  in: 'وارد', out: 'صادر', adjust: 'تعديل جرد', return_in: 'مرتجع بيع', return_out: 'مرتجع مورد', transfer: 'تحويل',
}
const TYPE_TONE: Record<string, string> = { in: 'gr', out: 'or', adjust: 'bl', return_in: 'pu', return_out: 'rd', transfer: '' }

export default function Inventory() {
  const { db, commit, user, toast, can } = useStore()
  const [tab, setTab] = useState<'movements' | 'count' | 'imei'>('movements')
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [adj, setAdj] = useState<{ variantId: string; qty: number; note: string } | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [imeiQ, setImeiQ] = useState('')

  const movements = useMemo(() => db.movements
    .filter((m) => (type === 'all' ? true : m.type === type))
    .filter((m) => search([variantName(db, m.variantId), m.ref, m.note], q))
    .slice(0, 300), [db, q, type])

  const lowStockVariants = db.variants.filter((v) => v.stock <= (db.products.find((p) => p.id === v.productId)?.minStock || 2))

  const applyAdjust = () => {
    if (!adj) return
    const v = db.variants.find((x) => x.id === adj.variantId)
    if (!v) return
    commit((d) => {
      const vv = d.variants.find((x) => x.id === adj.variantId)!
      vv.stock = round2(vv.stock + adj.qty)
      d.movements.unshift({
        id: uid('mv'), at: nowISO(), variantId: vv.id, productId: vv.productId, type: 'adjust', qty: adj.qty,
        ref: 'تعديل يدوي', note: adj.note, branchId: vv.branchId, userId: user!.id,
      })
      audit(d, user!.id, 'adjust', 'inventory', vv.id, `تعديل مخزون ${variantName(d, vv.id)} بمقدار ${adj.qty}`)
    })
    toast('تم تسجيل التعديل على المخزون')
    setAdj(null)
  }

  const saveCount = () => {
    const diffs = Object.entries(counts).filter(([id, n]) => {
      const v = db.variants.find((x) => x.id === id)
      return v && Number(n) !== v.stock
    })
    if (!diffs.length) { toast('مفيش فروقات في الجرد', 'info'); return }
    commit((d) => {
      diffs.forEach(([id, n]) => {
        const v = d.variants.find((x) => x.id === id)!
        const diff = round2(Number(n) - v.stock)
        v.stock = Number(n)
        d.movements.unshift({
          id: uid('mv'), at: nowISO(), variantId: v.id, productId: v.productId, type: 'adjust', qty: diff,
          ref: 'جرد مخزون', note: 'فرق جرد فعلي', branchId: v.branchId, userId: user!.id,
        })
      })
      audit(d, user!.id, 'stock_count', 'inventory', 'batch', `جرد ${diffs.length} صنف`)
    })
    setCounts({})
    toast(`تم تسجيل جرد ${diffs.length} صنف`)
  }

  const imeis = useMemo(() => db.imeis
    .filter((i) => search([i.imei, variantName(db, i.variantId)], imeiQ))
    .slice(0, 300), [db, imeiQ])

  return (
    <>
      <PageHead title="المخزون والحركات" sub={`قيمة المخزون ${money0(inventoryValue(db))} · ${db.variants.length} نسخة · ${db.imeis.length} IMEI`}>
        <Seg value={tab} onChange={setTab} options={[
          { v: 'movements', l: 'حركات المخزون' }, { v: 'count', l: 'جرد' }, { v: 'imei', l: 'أجهزة IMEI' },
        ]} />
        {can('inventory', 'c') && <button className="btn btn-p" onClick={() => setAdj({ variantId: db.variants[0]?.id || '', qty: 1, note: '' })}><Icon name="plus" size={15} /> تعديل مخزون</button>}
      </PageHead>

      {tab === 'movements' && (
        <Card>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <input className="inp" style={{ width: 240 }} placeholder="بحث بالمنتج أو المرجع" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="sel" style={{ width: 160 }} value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">كل الحركات</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn btn-sm" onClick={() => exportCSV('stock-movements', [['التاريخ', 'المنتج', 'النوع', 'الكمية', 'المرجع'], ...movements.map((m) => [fmtDT(m.at), variantName(db, m.variantId), TYPE_LABEL[m.type], m.qty, m.ref])])}>
              <Icon name="download" size={14} /> CSV
            </button>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>التاريخ</th><th>المنتج</th><th>النوع</th><th>الكمية</th><th>المرجع</th><th>ملاحظة</th><th>المستخدم</th></tr></thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>{fmtDT(m.at)}</td>
                    <td style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>{variantName(db, m.variantId)}</td>
                    <td><Tag tone={TYPE_TONE[m.type]}>{TYPE_LABEL[m.type]}</Tag></td>
                    <td className={'num ' + (m.qty > 0 ? 'up' : 'down')}>{m.qty > 0 ? '+' : ''}{m.qty}</td>
                    <td className="mono">{m.ref}</td>
                    <td className="mut">{m.note || '—'}</td>
                    <td className="mut">{db.users.find((u) => u.id === m.userId)?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!movements.length && <Empty title="مفيش حركات" />}
        </Card>
      )}

      {tab === 'count' && (
        <Card title="جرد المخزون" extra={<button className="btn btn-p btn-sm" onClick={saveCount}><Icon name="check" size={14} /> حفظ الجرد</button>}>
          <div className="mut" style={{ fontSize: 12, marginBottom: 8 }}>اكتب الكمية الفعلية اللي عدّيتها — أي فرق يتسجل كتعديل مخزون تلقائيًا.</div>
          <div className="tbl-wrap" style={{ maxHeight: 520 }}>
            <table className="tbl">
              <thead><tr><th>المنتج</th><th>باركود</th><th>الرصيد بالنظام</th><th>الكمية الفعلية</th><th>الفرق</th></tr></thead>
              <tbody>
                {db.variants.slice(0, 200).map((v) => {
                  const counted = counts[v.id]
                  const diff = counted != null ? round2(counted - v.stock) : 0
                  return (
                    <tr key={v.id}>
                      <td>{variantName(db, v.id)}</td>
                      <td className="mono mut">{v.barcode}</td>
                      <td className="num">{v.stock}</td>
                      <td><input className="inp num" style={{ width: 90, height: 30 }} type="number" value={counted ?? ''} placeholder={String(v.stock)} onChange={(e) => setCounts({ ...counts, [v.id]: Number(e.target.value) })} /></td>
                      <td className={'num ' + (diff === 0 ? 'mut' : diff > 0 ? 'up' : 'down')}>{counted != null ? (diff > 0 ? '+' : '') + diff : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'imei' && (
        <Card>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input className="inp" style={{ width: 260 }} placeholder="بحث برقم IMEI أو المنتج" value={imeiQ} onChange={(e) => setImeiQ(e.target.value)} />
          </div>
          <div className="tbl-wrap" style={{ maxHeight: 560 }}>
            <table className="tbl">
              <thead><tr><th>IMEI</th><th>المنتج</th><th>الحالة</th><th>الضمان</th><th>تاريخ الإدخال</th></tr></thead>
              <tbody>
                {imeis.map((i) => (
                  <tr key={i.id}>
                    <td className="mono">{i.imei}</td>
                    <td>{variantName(db, i.variantId)}</td>
                    <td><Tag tone={i.status === 'in_stock' ? 'gr' : i.status === 'sold' ? 'bl' : 'or'}>{i.status === 'in_stock' ? 'في المخزن' : i.status === 'sold' ? 'مُباع' : i.status === 'returned' ? 'مرتجع' : 'تالف'}</Tag></td>
                    <td>{i.warrantyMonths} شهر</td>
                    <td className="mut">{fmtDT(i.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!imeis.length && <Empty title="مفيش أجهزة مطابقة" />}
        </Card>
      )}

      {adj && (
        <Modal title="تعديل مخزون" onClose={() => setAdj(null)} footer={
          <>
            <button className="btn btn-p" onClick={applyAdjust}>حفظ</button>
            <button className="btn" onClick={() => setAdj(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="المنتج" full>
              <select className="sel" value={adj.variantId} onChange={(e) => setAdj({ ...adj, variantId: e.target.value })}>
                {db.variants.slice(0, 400).map((v) => <option key={v.id} value={v.id}>{variantName(db, v.id)} — {v.stock}</option>)}
              </select>
            </Field>
            <Field label="الكمية (+ أو −)"><input className="inp num" type="number" value={adj.qty} onChange={(e) => setAdj({ ...adj, qty: Number(e.target.value) })} /></Field>
            <Field label="السبب"><input className="inp" value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="تالف / فرق جرد / هدية" /></Field>
          </div>
        </Modal>
      )}
    </>
  )
}
