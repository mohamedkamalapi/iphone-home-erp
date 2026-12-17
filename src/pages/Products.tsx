import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { money, money0, num, round2, nowISO, uid, search } from '../lib/format'
import { barcodeSVG, barcodeDigits, makeBarcode } from '../lib/barcode'
import { stockOfProduct, variantName } from '../lib/queries'
import { audit } from '../lib/posting'
import type { Product, Variant } from '../lib/types'

type VRow = { id?: string; label: string; storage: string; color: string; cost: number; price: number; stock: number; barcode?: string }

const emptyProduct = () => ({
  id: '', name: '', brandId: 'br-apple', categoryId: 'c-iphone', model: '', condition: 'new' as const,
  warrantyMonths: 12, minStock: 2, supplierId: '', trackImei: true, active: true,
  variants: [{ label: '', storage: '', color: '', cost: 0, price: 0, stock: 0 }] as VRow[],
})

export default function Products() {
  const { db, commit, user, toast, can } = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [lowOnly, setLowOnly] = useState(false)
  const [form, setForm] = useState<ReturnType<typeof emptyProduct> | null>(null)
  const [labelsFor, setLabelsFor] = useState<Product | null>(null)
  const [copies, setCopies] = useState(1)
  const [size, setSize] = useState<'50x30' | '40x25'>(db.settings.labelSize)

  const rows = useMemo(() => db.products
    .filter((p) => (cat === 'all' ? true : p.categoryId === cat))
    .filter((p) => (lowOnly ? stockOfProduct(db, p.id) <= (p.minStock || 2) : true))
    .filter((p) => search([p.name, p.model, p.sku, ...db.variants.filter((v) => v.productId === p.id).map((v) => v.barcode)], q))
    .slice(0, 200), [db, q, cat, lowOnly])

  const openNew = () => setForm(emptyProduct())

  const openEdit = (p: Product) => {
    const vs = db.variants.filter((v) => v.productId === p.id)
    setForm({
      id: p.id, name: p.name, brandId: p.brandId, categoryId: p.categoryId, model: p.model,
      condition: p.condition, warrantyMonths: p.warrantyMonths, minStock: p.minStock,
      supplierId: p.supplierId || '', trackImei: p.trackImei, active: p.active,
      variants: vs.map((v) => ({ id: v.id, label: v.label, storage: v.storage || '', color: v.color || '', cost: v.cost, price: v.price, stock: v.stock, barcode: v.barcode })),
    })
  }

  const save = () => {
    if (!form) return
    if (!form.name.trim()) { toast('اكتب اسم المنتج', 'err'); return }
    if (!form.variants.length || form.variants.every((v) => !v.price)) { toast('لازم سعر بيع لكل نسخة', 'err'); return }
    let createdBarcodes = 0
    commit((d) => {
      let p = d.products.find((x) => x.id === form.id)
      if (!p) {
        p = {
          id: uid('pr'), sku: 'SKU-' + String(d.products.length + 1001), name: form.name, brandId: form.brandId,
          categoryId: form.categoryId, model: form.model || form.name, condition: form.condition,
          warrantyMonths: form.warrantyMonths, minStock: form.minStock, supplierId: form.supplierId || undefined,
          trackImei: form.trackImei, active: true, createdAt: nowISO(),
        }
        d.products.push(p)
      } else {
        Object.assign(p, {
          name: form.name, brandId: form.brandId, categoryId: form.categoryId, model: form.model,
          condition: form.condition, warrantyMonths: form.warrantyMonths, minStock: form.minStock,
          supplierId: form.supplierId || undefined, trackImei: form.trackImei,
        })
      }
      form.variants.forEach((v) => {
        const existing = v.id ? d.variants.find((x) => x.id === v.id) : undefined
        const label = v.label || [v.storage, v.color].filter(Boolean).join(' / ') || 'افتراضي'
        if (existing) {
          const diff = v.stock - existing.stock
          Object.assign(existing, { label, storage: v.storage, color: v.color, cost: round2(v.cost), price: round2(v.price) })
          if (diff !== 0) {
            d.movements.unshift({
              id: uid('mv'), at: nowISO(), variantId: existing.id, productId: p!.id, type: 'adjust', qty: diff,
              ref: 'تعديل يدوي', note: 'تعديل كمية من شاشة المنتجات', branchId: 'b-1', userId: user!.id,
            })
          }
        } else {
          const barcode = v.barcode || makeBarcode(d.settings.barcodePrefix)
          createdBarcodes++
          const nv: Variant = {
            id: uid('vr'), productId: p!.id, label, storage: v.storage, color: v.color, barcode,
            cost: round2(v.cost), price: round2(v.price), wholesale: round2(v.price * 0.95),
            stock: v.stock, branchId: 'b-1',
          }
          d.variants.push(nv)
          d.movements.unshift({
            id: uid('mv'), at: nowISO(), variantId: nv.id, productId: p!.id, type: 'in', qty: v.stock,
            ref: 'رصيد افتتاحي', branchId: 'b-1', userId: user!.id,
          })
          if (form.trackImei && v.stock > 0) {
            for (let i = 0; i < v.stock; i++) {
              d.imeis.push({ id: uid('im'), variantId: nv.id, imei: String(350000000000000 + Math.floor(Math.random() * 999999999999)), status: 'in_stock', warrantyMonths: form.warrantyMonths, at: nowISO() })
            }
          }
        }
      })
      audit(d, user!.id, form.id ? 'update' : 'create', 'product', p.id, `${form.id ? 'تعديل' : 'إضافة'} منتج ${form.name}`)
    })
    toast(form.id ? 'تم تحديث المنتج' : `تم حفظ المنتج وتوليد ${createdBarcodes} باركود تلقائيًا`)
    setForm(null)
  }

  const remove = (p: Product) => {
    if (!can('products', 'd')) { toast('مش من صلاحياتك', 'err'); return }
    commit((d) => {
      const prod = d.products.find((x) => x.id === p.id)!
      prod.active = false
      audit(d, user!.id, 'delete', 'product', p.id, 'حذف (تعطيل) منتج ' + p.name)
    })
    toast('تم تعطيل المنتج — البيانات محفوظة في الحركات')
  }

  return (
    <>
      <PageHead title="المنتجات" sub={`${db.products.length} منتج · ${db.variants.length} نسخة · باركود يتولد تلقائيًا عند الحفظ`}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <input className="inp" style={{ width: 230, paddingInlineStart: 32 }} placeholder="بحث بالاسم أو الباركود…" value={q} onChange={(e) => setQ(e.target.value)} />
            <Icon name="search" size={15} style={{ position: 'absolute', insetInlineStart: 10, top: 12, opacity: 0.6 }} />
          </div>
          <select className="sel" style={{ width: 150 }} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">كل الأقسام</option>
            {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className={'btn ' + (lowOnly ? 'btn-o' : '')} onClick={() => setLowOnly(!lowOnly)}><Icon name="alert" size={14} /> نواقص</button>
          {can('products', 'c') && <button className="btn btn-p" onClick={openNew}><Icon name="plus" size={15} /> منتج جديد</button>}
        </div>
      </PageHead>

      <Card>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr><th>المنتج</th><th>القسم</th><th>الماركة</th><th>النسخ</th><th>المخزون</th><th>سعر البيع</th><th>التكلفة</th><th>باركود</th><th></th></tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const vs = db.variants.filter((v) => v.productId === p.id)
                const stock = stockOfProduct(db, p.id)
                const prices = vs.map((v) => v.price)
                return (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <div className="mut" style={{ fontSize: 11 }}>{p.model} {p.trackImei ? '· IMEI' : ''} · {p.warrantyMonths} شهر ضمان</div>
                    </td>
                    <td>{db.categories.find((c) => c.id === p.categoryId)?.name}</td>
                    <td>{db.brands.find((b) => b.id === p.brandId)?.name}</td>
                    <td>{vs.length}</td>
                    <td><Tag tone={stock === 0 ? 'rd' : stock <= p.minStock ? 'or' : 'gr'}>{stock}</Tag></td>
                    <td className="num">{money0(Math.min(...prices))}{prices.length > 1 ? <div className="mut" style={{ fontSize: 10.5 }}>حتى {money0(Math.max(...prices))}</div> : null}</td>
                    <td className="num mut">{money0(vs[0]?.cost || 0)}</td>
                    <td className="mono mut">{vs[0]?.barcode}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {can('products', 'e') && <button className="btn btn-ico btn-sm" title="تعديل" onClick={() => openEdit(p)}><Icon name="edit" size={13} /></button>}
                        <button className="btn btn-ico btn-sm" title="طباعة ملصقات" onClick={() => { setLabelsFor(p); setCopies(1) }}><Icon name="barcode" size={13} /></button>
                        {can('products', 'd') && <button className="btn btn-ico btn-sm" title="تعطيل" onClick={() => remove(p)}><Icon name="trash" size={13} /></button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty icon="products" title="مفيش منتجات مطابقة" hint="جرّب بحث تاني أو أضف منتج جديد" />}
      </Card>

      {form && (
        <Modal title={form.id ? 'تعديل منتج' : 'منتج جديد'} onClose={() => setForm(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={save}><Icon name="check" size={15} /> حفظ وتوليد الباركود</button>
            <button className="btn" onClick={() => setForm(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="اسم المنتج"><input className="inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="آيفون 18 برو ماكس" /></Field>
            <Field label="الموديل"><input className="inp" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
            <Field label="القسم">
              <select className="sel" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="الماركة">
              <select className="sel" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                {db.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="الحالة">
              <select className="sel" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as any })}>
                <option value="new">جديد</option><option value="used">مستعمل</option><option value="openbox">مفتوح الكرتونة</option>
              </select>
            </Field>
            <Field label="الضمان (شهور)"><input className="inp num" type="number" value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: Number(e.target.value) })} /></Field>
            <Field label="حد التنبيه للمخزون"><input className="inp num" type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} /></Field>
            <Field label="المورد">
              <select className="sel" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">بدون</option>
                {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <div className="field full">
              <label className="chk"><input type="checkbox" checked={form.trackImei} onChange={(e) => setForm({ ...form, trackImei: e.target.checked })} /> تتبع IMEI / سيريال (للأجهزة)</label>
            </div>
          </div>

          <div className="hr" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <b style={{ fontSize: 13 }}>النسخ (ستوريج / لون)</b>
            <button className="btn btn-sm" onClick={() => setForm({ ...form, variants: [...form.variants, { label: '', storage: '', color: '', cost: 0, price: 0, stock: 0 }] })}>
              <Icon name="plus" size={13} /> نسخة
            </button>
          </div>
          {form.variants.map((v, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 90px 90px 80px auto', gap: 6, marginBottom: 6 }}>
              <input className="inp" placeholder="اسم النسخة (اختياري)" value={v.label} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, label: e.target.value } : x) })} />
              <input className="inp" placeholder="256GB" value={v.storage} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, storage: e.target.value } : x) })} />
              <input className="inp" placeholder="تيتانيوم أسود" value={v.color} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, color: e.target.value } : x) })} />
              <input className="inp num" type="number" placeholder="تكلفة" value={v.cost} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, cost: Number(e.target.value) } : x) })} />
              <input className="inp num" type="number" placeholder="سعر" value={v.price} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, price: Number(e.target.value) } : x) })} />
              <input className="inp num" type="number" placeholder="كمية" value={v.stock} onChange={(e) => setForm({ ...form, variants: form.variants.map((x, i) => i === idx ? { ...x, stock: Number(e.target.value) } : x) })} />
              <button className="btn btn-ico" onClick={() => setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })}><Icon name="close" size={14} /></button>
            </div>
          ))}
          <div className="mut" style={{ fontSize: 11.5, marginTop: 6 }}>الباركود (EAN-13) يتولد تلقائيًا لكل نسخة عند الحفظ — تقدر تغيّره من شاشة المشتريات.</div>
        </Modal>
      )}

      {labelsFor && (
        <Modal title="طباعة ملصقات الباركود" onClose={() => setLabelsFor(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={() => window.print()}><Icon name="print" size={15} /> طباعة</button>
            <button className="btn" onClick={() => setLabelsFor(null)}>إغلاق</button>
          </>
        }>
          <div className="no-print" style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
            <Seg value={size} onChange={(s) => setSize(s)} options={[{ v: '50x30', l: '50×30mm' }, { v: '40x25', l: '40×25mm' }]} />
            <label style={{ fontSize: 12 }} className="mut">عدد النسخ لكل صنف</label>
            <input className="inp num" style={{ width: 70 }} type="number" value={copies} onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))} />
            <span className="pill">الملصق فيه: اسم المحل · المنتج · السعر · الباركود</span>
          </div>
          <div className="labels">
            {db.variants.filter((v) => v.productId === labelsFor.id).flatMap((v) =>
              Array.from({ length: copies }).map((_, i) => (
                <div className={'lbl ' + (size === '40x25' ? 'sm' : '')} key={v.id + i}>
                  <div className="shop">{db.settings.storeName} · {db.settings.phone1}</div>
                  <b>{labelsFor.name} {v.label !== 'افتراضي' ? '· ' + v.label : ''}</b>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <span className="pr">{money0(v.price)}</span>
                    <span style={{ fontSize: 8, color: '#666' }}>{db.settings.currency}</span>
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: barcodeSVG(v.barcode, { height: 40 }) }} />
                  <div className="mono" style={{ fontSize: 8, textAlign: 'center', color: '#333' }}>{barcodeDigits(v.barcode)}</div>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
