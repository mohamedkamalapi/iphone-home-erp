import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Tag, Seg } from '../components/ui'
import { Icon } from '../components/icons'
import { money, money0, num, round2, nowISO, fmtDate, fmtTime, uid } from '../lib/format'
import { postSale, refundSale, audit } from '../lib/posting'
import { barcodeSVG, barcodeDigits } from '../lib/barcode'
import { qrSVG } from '../lib/qr'
import { methodLabel, variantName } from '../lib/queries'
import type { Sale, SaleItem, PaymentLine, PayMethod } from '../lib/types'

export default function POS() {
  const { db, commit, user, toast, can } = useStore()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [cart, setCart] = useState<SaleItem[]>([])
  const [customerId, setCustomerId] = useState('')
  const [notes, setNotes] = useState('')
  const [disc, setDisc] = useState({ value: 0, type: 'amount' as 'amount' | 'percent' })
  const [payOpen, setPayOpen] = useState(false)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [split, setSplit] = useState<{ method: PayMethod; amount: number }[]>([])
  const [inst, setInst] = useState({ months: 12, down: 0 })
  const [paidCash, setPaidCash] = useState(0)
  const [lastSale, setLastSale] = useState<Sale | null>(null)
  const [receiptKind, setReceiptKind] = useState<'thermal' | 'a4'>('thermal')
  const [priceLine, setPriceLine] = useState<SaleItem | null>(null)
  const [priceVal, setPriceVal] = useState(0)
  const [reason, setReason] = useState('')
  const [refundOpen, setRefundOpen] = useState(false)
  const [holdOpen, setHoldOpen] = useState(false)
  const [shiftOpen, setShiftOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [countCash, setCountCash] = useState(0)
  const scanRef = useRef<HTMLInputElement>(null)
  const discRef = useRef<HTMLInputElement>(null)

  const currency = db.settings.currency
  const roleDef = user ? db.roles[user.role] : null
  const openShift = db.shifts.find((s) => !s.closedAt)

  const variants = useMemo(() => {
    const q = query.trim().toLowerCase()
    return db.variants
      .filter((v) => v.stock > 0 || db.products.find((p) => p.id === v.productId)?.categoryId === 'c-services')
      .filter((v) => {
        const p = db.products.find((x) => x.id === v.productId)
        if (!p || !p.active) return false
        if (cat !== 'all' && p.categoryId !== cat) return false
        if (!q) return true
        const imeiHit = db.imeis.some((i) => i.variantId === v.id && i.status === 'in_stock' && i.imei.includes(q))
        return (p.name + ' ' + v.label + ' ' + v.barcode + ' ' + p.model).toLowerCase().includes(q) || imeiHit
      })
      .slice(0, 60)
  }, [db, query, cat])

  const subtotal = round2(cart.reduce((a, i) => a + i.price * i.qty, 0))
  const lineDiscount = round2(cart.reduce((a, i) => a + Math.max(0, i.listPrice - i.price) * i.qty, 0))
  const invoiceDiscount = disc.type === 'percent' ? round2((subtotal * disc.value) / 100) : round2(disc.value)
  const taxable = Math.max(0, subtotal - invoiceDiscount)
  const tax = db.settings.taxEnabled ? round2((taxable * db.settings.taxRate) / 100) : 0
  const total = round2(taxable + tax)
  const cogs = round2(cart.reduce((a, i) => a + i.cost * i.qty, 0))

  const focusScan = () => setTimeout(() => scanRef.current?.focus(), 40)
  useEffect(() => { focusScan() }, [])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); if (cart.length) setPayOpen(true) }
      if (e.key === 'F4') { e.preventDefault(); discRef.current?.focus() }
      if (e.key === 'Escape' && !payOpen && !priceLine && !lastSale) { setCart([]); setDisc({ value: 0, type: 'amount' }) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [cart.length, payOpen, priceLine, lastSale])

  const addVariant = (variantId: string, imei?: string) => {
    const v = db.variants.find((x) => x.id === variantId)
    if (!v) return
    const prod = db.products.find((p) => p.id === v.productId)!
    const isService = prod.categoryId === 'c-services'
    if (v.stock <= 0 && !isService) { toast('القطعة دي خلصت من المخزون', 'err'); return }
    setCart((c) => {
      const found = c.find((i) => i.variantId === v.id)
      if (found && !prod.trackImei) {
        if (found.qty + 1 > v.stock) { toast('الكمية المتاحة ' + v.stock + ' بس', 'err'); return c }
        return c.map((i) => (i.variantId === v.id ? { ...i, qty: i.qty + 1 } : i))
      }
      if (found) { toast('القطعة متسجلة بالفعل — عدّل الكمية من الفاتورة', 'info'); return c }
      const unit = imei || db.imeis.find((i) => i.variantId === v.id && i.status === 'in_stock')?.imei
      return [...c, {
        variantId: v.id, productId: v.productId, name: prod.name + (v.label !== 'افتراضي' ? ' · ' + v.label : ''),
        qty: 1, price: v.price, listPrice: v.price, cost: v.cost, discount: 0, imei: prod.trackImei ? unit : undefined,
      }]
    })
    setQuery('')
    if (window.innerWidth <= 860) setSheetOpen(true)
    focusScan()
  }

  const onScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    const q = query.trim()
    if (!q) return
    const v = db.variants.find((x) => x.barcode === q)
    if (v) { addVariant(v.id); return }
    const im = db.imeis.find((x) => x.imei === q && x.status === 'in_stock')
    if (im) { addVariant(im.variantId, im.imei); return }
    const byName = variants[0]
    if (byName) { addVariant(byName.id); return }
    toast('مفيش قطعة بالباركود أو الاسم ده', 'err')
    setQuery('')
  }

  const setQty = (variantId: string, qty: number) => {
    const v = db.variants.find((x) => x.id === variantId)
    const prod = db.products.find((p) => p.id === v?.productId)
    const max = prod?.categoryId === 'c-services' ? 99 : v?.stock || 1
    setCart((c) => c.map((i) => (i.variantId === variantId ? { ...i, qty: Math.max(1, Math.min(max, qty)) } : i)))
  }

  const applyPrice = () => {
    if (!priceLine) return
    const v = db.variants.find((x) => x.id === priceLine.variantId)!
    const p = Number(priceVal) || 0
    if (p <= 0) { toast('السعر غير صحيح', 'err'); return }
    if (!roleDef?.priceEdit && p !== v.price) { toast('تعديل السعر مش من صلاحياتك', 'err'); return }
    if (p < v.cost && !reason.trim()) { toast('السعر أقل من التكلفة — اكتب سبب الخصم', 'err'); return }
    setCart((c) => c.map((i) => (i.variantId === priceLine.variantId
      ? { ...i, price: p, discount: Math.max(0, i.listPrice - p), reason: reason || i.reason }
      : i)))
    toast('تم تعديل السعر' + (p < v.cost ? ' (أقل من التكلفة — مسجّل بسبب)' : ''))
    setPriceLine(null); setReason(''); focusScan()
  }

  const resetCart = () => {
    setCart([]); setDisc({ value: 0, type: 'amount' }); setCustomerId(''); setNotes(''); setSplit([]); setPaidCash(0)
  }

  const finishSale = (payments: PaymentLine[], planInfo?: { months: number; down: number }) => {
    if (!cart.length) return
    if (payments.some((p) => p.method === 'installment') && !customerId) {
      toast('لازم تختار عميل للتقسيط', 'err'); return
    }
    const paid = round2(payments.reduce((a, p) => a + p.amount, 0))
    const sale: Sale = {
      id: uid('sa'), no: 'INV-' + String((db.counters.sale || 0) + 1).padStart(5, '0'), at: nowISO(),
      userId: user!.id, customerId: customerId || undefined, items: cart,
      subtotal, lineDiscount, invoiceDiscount, discountType: disc.type, taxRate: db.settings.taxEnabled ? db.settings.taxRate : 0,
      tax, total, paid, change: Math.max(0, round2(paid - total)), payments,
      notes, shiftId: openShift?.id, status: 'completed', branchId: 'b-1',
    }
    commit((d) => {
      d.counters.sale = (d.counters.sale || 0) + 1
      d.sales.push(sale)
      postSale(d, sale)
      if (planInfo && customerId) {
        const planId = uid('pl')
        d.counters.plan = (d.counters.plan || 0) + 1
        d.plans.push({
          id: planId, no: 'INS-' + String(d.counters.plan).padStart(4, '0'), customerId, saleId: sale.id,
          total, downPayment: planInfo.down, months: planInfo.months, startDate: nowISO(), createdAt: nowISO(),
          note: 'تقسيط من نقطة البيع',
        })
        sale.planId = planId
        const financed = round2(total - planInfo.down)
        const per = round2(financed / planInfo.months)
        for (let m = 1; m <= planInfo.months; m++) {
          const due = new Date(); due.setMonth(due.getMonth() + m)
          d.installments.push({
            id: uid('in'), planId, no: m, dueDate: due.toISOString(),
            amount: m === planInfo.months ? round2(financed - per * (planInfo.months - 1)) : per, paid: 0,
          })
        }
      }
    })
    setLastSale(sale)
    setPayOpen(false)
    resetCart()
    toast('تم حفظ الفاتورة ' + sale.no)
  }

  const confirmPay = () => {
    if (method === 'installment') {
      const down = round2(inst.down || total * 0.3)
      finishSale([{ method: 'installment', amount: down }], { months: inst.months, down })
      return
    }
    if (method === 'split') {
      const valid = split.filter((s) => s.amount > 0)
      const paid = round2(valid.reduce((a, s) => a + s.amount, 0))
      if (paid < total - 0.5) { toast('المبلغ المدفوع أقل من الإجمالي', 'err'); return }
      finishSale(valid.map((s) => ({ method: s.method, amount: s.amount, accountId: accountFor(s.method) })))
      return
    }
    const accountId = accountFor(method)
    const cash = paidCash || total
    if (cash < total - 0.5) { toast('المبلغ المدفوع أقل من الإجمالي', 'err'); return }
    finishSale([{ method, amount: total, accountId }])
  }

  const accountFor = (m: PayMethod) => {
    if (m === 'bank' || m === 'card') return db.accounts.find((a) => a.type === 'bank')?.id
    if (m === 'instapay') return db.accounts.find((a) => a.provider === 'InstaPay')?.id || db.accounts.find((a) => a.type === 'wallet')?.id
    if (m === 'wallet') return db.accounts.find((a) => a.provider === 'Vodafone Cash')?.id || db.accounts.find((a) => a.type === 'wallet')?.id
    return db.accounts.find((a) => a.type === 'cash')?.id
  }

  const holdInvoice = () => {
    if (!cart.length) return
    const sale: Sale = {
      id: uid('sa'), no: 'HLD-' + String((db.counters.held || 0) + 1).padStart(4, '0'), at: nowISO(),
      userId: user!.id, customerId: customerId || undefined, items: cart,
      subtotal, lineDiscount, invoiceDiscount, discountType: disc.type, taxRate: 0, tax: 0, total, paid: 0,
      change: 0, payments: [], notes, status: 'held', branchId: 'b-1',
    }
    commit((d) => { d.counters.held = (d.counters.held || 0) + 1; d.sales.push(sale) })
    resetCart()
    toast('تم تعليق الفاتورة — تقدر ترجع لها من «الفواتير المعلقة»')
  }

  const resume = (s: Sale) => {
    setCart(s.items); setCustomerId(s.customerId || ''); setNotes(s.notes || '')
    setDisc({ value: s.invoiceDiscount, type: 'amount' })
    commit((d) => { d.sales = d.sales.filter((x) => x.id !== s.id) })
    setHoldOpen(false)
    toast('تم استرجاع الفاتورة المعلقة')
  }

  const closeShift = () => {
    if (!openShift) return
    commit((d) => {
      const sh = d.shifts.find((s) => s.id === openShift.id)!
      const salesCash = d.sales.filter((s) => s.status === 'completed' && s.shiftId === sh.id)
        .reduce((a, s) => a + s.payments.filter((p) => p.method === 'cash').reduce((x, p) => x + p.amount, 0), 0)
      sh.closedAt = nowISO()
      sh.closingCash = Number(countCash) || 0
      sh.expectedCash = round2(sh.openingCash + salesCash)
      sh.variance = round2(sh.closingCash - sh.expectedCash)
      audit(d, user!.id, 'shift_close', 'shift', sh.id, `إغلاق وردية بفرق ${sh.variance}`)
    })
    setShiftOpen(false)
    toast('تم إغلاق الوردية')
  }

  const openNewShift = () => {
    commit((d) => {
      d.shifts.push({ id: uid('sh'), userId: user!.id, openedAt: nowISO(), openingCash: Number(countCash) || 0 })
    })
    setShiftOpen(false)
    toast('تم فتح وردية جديدة')
  }

  return (
    <>
      <PageHead title="نقطة البيع" sub={`${openShift ? 'وردية مفتوحة من ' + fmtTime(openShift.openedAt) : 'مفيش وردية مفتوحة'} · F2 دفع · F4 خصم · Esc إلغاء`}>
        <button className="btn" onClick={() => setHoldOpen(true)}><Icon name="clock" size={15} /> المعلقة ({db.sales.filter((s) => s.status === 'held').length})</button>
        {can('pos', 'c') && <button className="btn" onClick={() => setRefundOpen(true)}><Icon name="refresh" size={15} /> مرتجع</button>}
        <button className={'btn ' + (openShift ? 'btn-o' : 'btn-g')} onClick={() => { setCountCash(0); setShiftOpen(true) }}>
          <Icon name="cash" size={15} /> {openShift ? 'إغلاق الوردية' : 'فتح وردية'}
        </button>
      </PageHead>

      <div className="pos">
        <div className={'bill' + (sheetOpen ? ' open' : '')}>
          <div className="sheet-head" onClick={() => setSheetOpen(!sheetOpen)}>
            <div className="grip" />
            <span style={{ fontSize: 13, fontWeight: 700 }}>الفاتورة ({cart.length})</span>
            <b>{money0(total)}</b>
            <Icon name="chevron" size={16} style={{ transform: sheetOpen ? 'rotate(90deg)' : 'rotate(-90deg)', transition: '.2s' }} />
          </div>
          <Card title="الفاتورة" extra={<span className="pill">{cart.length} صنف</span>}>
            <div className="lines">
              {cart.map((i) => {
                const prod = db.products.find((p) => p.id === i.productId)
                const available = db.imeis.filter((x) => x.variantId === i.variantId && (x.status === 'in_stock' || x.imei === i.imei))
                return (
                  <div className="line" key={i.variantId}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.name}</b>
                      <div className="mut" style={{ fontSize: 10.5 }}>
                        {money0(i.price)} × {i.qty}
                        {i.price < i.listPrice && <span style={{ color: 'var(--or)' }}> · خصم {money0(i.listPrice - i.price)}</span>}
                        {i.price < i.cost && <span style={{ color: 'var(--rd)' }}> · أقل من التكلفة</span>}
                      </div>
                      {prod?.trackImei && (
                        <select className="sel" style={{ height: 26, width: 168, fontSize: 10.5, marginTop: 4, padding: '0 6px' }}
                          value={i.imei || ''} onChange={(e) => setCart((c) => c.map((x) => x.variantId === i.variantId ? { ...x, imei: e.target.value } : x))}>
                          <option value="">بدون IMEI</option>
                          {available.map((u) => <option key={u.id} value={u.imei}>{u.imei}</option>)}
                        </select>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <span className="num" style={{ fontWeight: 800, fontSize: 12.5 }}>{money0(i.price * i.qty)}</span>
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <div className="qty">
                          <button onClick={() => setQty(i.variantId, i.qty - 1)}>−</button>
                          <span>{i.qty}</span>
                          <button onClick={() => setQty(i.variantId, i.qty + 1)}>+</button>
                        </div>
                        <button className="btn btn-ico btn-sm" title="تعديل السعر"
                          onClick={() => { setPriceLine(i); setPriceVal(i.price); setReason('') }}><Icon name="edit" size={13} /></button>
                        <button className="btn btn-ico btn-sm" title="حذف"
                          onClick={() => setCart((c) => c.filter((x) => x.variantId !== i.variantId))}><Icon name="close" size={13} /></button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {!cart.length && <Empty icon="scan" title="الفاتورة فاضية" hint="امسح باركود أو اختار منتج من الشبكة" />}
            </div>

            <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
              <div className="tot"><span className="mut">الإجمالي الفرعي</span><span className="num">{money(subtotal, currency)}</span></div>
              {lineDiscount > 0 && <div className="tot"><span className="mut">خصم أصناف</span><span className="num" style={{ color: 'var(--or)' }}>− {money0(lineDiscount)}</span></div>}
              <div className="tot" style={{ alignItems: 'center' }}>
                <span className="mut">خصم الفاتورة</span>
                <span style={{ display: 'flex', gap: 4 }}>
                  <input ref={discRef} className="inp num" style={{ width: 74, height: 30, textAlign: 'center' }} value={disc.value}
                    onChange={(e) => setDisc({ ...disc, value: Math.max(0, Number(e.target.value) || 0) })} />
                  <select className="sel" style={{ width: 58, height: 30, padding: '0 4px' }} value={disc.type}
                    onChange={(e) => setDisc({ ...disc, type: e.target.value as any })}>
                    <option value="amount">ج.م</option><option value="percent">%</option>
                  </select>
                </span>
              </div>
              {tax > 0 && <div className="tot"><span className="mut">ضريبة {db.settings.taxRate}%</span><span className="num">{money0(tax)}</span></div>}
              <div className="tot big"><span>الإجمالي</span><span className="num">{money(total, currency)}</span></div>
              {disc.type === 'percent' && disc.value > (roleDef?.discountLimit || 0) && (
                <div style={{ fontSize: 11, color: 'var(--rd)' }}>الخصم أكبر من حد صلاحيتك ({roleDef?.discountLimit}%)</div>
              )}
            </div>

            <div className="field" style={{ marginTop: 8 }}>
              <select className="sel" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">عميل نقدي (بدون تسجيل)</option>
                {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
              </select>
            </div>
            <input className="inp" style={{ marginTop: 6 }} placeholder="ملاحظات على الفاتورة" value={notes} onChange={(e) => setNotes(e.target.value)} />

            <div className="bill-actions" style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button className="btn btn-g" style={{ flex: 1, height: 46, justifyContent: 'center', fontSize: 15 }} disabled={!cart.length} onClick={() => { setPaidCash(total); setPayOpen(true) }}>
                <Icon name="card" size={17} /> تحصيل (F2)
              </button>
              <button className="btn" onClick={holdInvoice} disabled={!cart.length} title="تعليق"><Icon name="clock" size={16} /></button>
              <button className="btn" onClick={resetCart} disabled={!cart.length} title="إلغاء (Esc)"><Icon name="trash" size={16} /></button>
            </div>
          </Card>
          <div className="sheet-foot">
            <button className="btn btn-ico" onClick={holdInvoice} disabled={!cart.length} title="تعليق الفاتورة"><Icon name="clock" size={16} /></button>
            <button className="btn btn-ico" onClick={resetCart} disabled={!cart.length} title="إلغاء"><Icon name="trash" size={16} /></button>
            <div style={{ flex: 1, textAlign: 'start', lineHeight: 1.2 }}>
              <small className="mut" style={{ fontSize: 11 }}>الإجمالي</small>
              <div><b style={{ fontSize: 19 }}>{money0(total)}</b></div>
            </div>
            <button className="btn btn-g" disabled={!cart.length}
              onClick={() => { setPaidCash(total); setPayOpen(true); setSheetOpen(false) }}>
              <Icon name="card" size={17} /> تحصيل
            </button>
          </div>
        </div>
        <div>
          <Card>
            <div className="scan">
              <Icon name="barcode" size={20} />
              <input ref={scanRef} className="inp" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onScan}
                placeholder="امسح الباركود أو اكتب اسم المنتج / IMEI ثم Enter" aria-label="بحث أو مسح باركود" />
              <button className="btn btn-ico" onClick={focusScan} title="تركيز على السكانر"><Icon name="scan" size={16} /></button>
            </div>
            <div className="chips scroll" style={{ marginTop: 10 }}>
              <button className={'chip ' + (cat === 'all' ? 'on' : '')} onClick={() => setCat('all')}>الكل</button>
              {db.categories.filter((c) => !c.parentId).map((c) => (
                <button key={c.id} className={'chip ' + (cat === c.id ? 'on' : '')} onClick={() => setCat(c.id)}>{c.name}</button>
              ))}
            </div>
            <div className="pos-grid">
              {variants.map((v) => {
                const p = db.products.find((x) => x.id === v.productId)!
                return (
                  <button key={v.id} className="pcard" onClick={() => addVariant(v.id)}>
                    <b>{p.name}{v.label !== 'افتراضي' ? ' · ' + v.label : ''}</b>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <span>{money0(v.price)}</span>
                      <em>{p.categoryId === 'c-services' ? 'خدمة' : v.stock + ' متاح'}</em>
                    </div>
                  </button>
                )
              })}
            </div>
            {!variants.length && <Empty icon="search" title="مفيش نتايج" hint="جرّب باركود أو اسم تاني" />}
          </Card>
        </div>

      </div>

      {priceLine && (
        <Modal title="تعديل سعر الصنف" onClose={() => setPriceLine(null)} footer={
          <>
            <button className="btn btn-p" onClick={applyPrice}>حفظ السعر</button>
            <button className="btn" onClick={() => setPriceLine(null)}>إلغاء</button>
          </>
        }>
          <div className="mut" style={{ marginBottom: 8 }}>{priceLine.name}</div>
          <div className="form">
            <Field label="السعر الأصلي"><input className="inp num" value={priceLine.listPrice} disabled /></Field>
            <Field label="التكلفة"><input className="inp num" value={priceLine.cost} disabled /></Field>
            <Field label="السعر الجديد"><input className="inp num" type="number" value={priceVal} onChange={(e) => setPriceVal(Number(e.target.value))} autoFocus /></Field>
            <Field label="سبب الخصم (مطلوب لو أقل من التكلفة)"><input className="inp" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: عميل دائم" /></Field>
          </div>
          {priceVal < priceLine.cost && <div style={{ color: 'var(--rd)', fontSize: 12, marginTop: 8 }}>تحذير: السعر أقل من التكلفة — هامش سلبي</div>}
        </Modal>
      )}

      {payOpen && (
        <Modal title="الدفع" onClose={() => setPayOpen(false)} footer={
          <>
            <button className="btn btn-g" onClick={confirmPay}><Icon name="check" size={15} /> تأكيد الدفع وحفظ الفاتورة</button>
            <button className="btn" onClick={() => setPayOpen(false)}>رجوع</button>
          </>
        }>
          <div className="row" style={{ borderBottom: 0, paddingTop: 0 }}>
            <span className="mut">الإجمالي المطلوب</span>
            <b style={{ fontSize: 20 }}>{money(total, currency)}</b>
          </div>
          <div className="pays">
            {(['cash', 'bank', 'instapay', 'card', 'wallet', 'split', 'installment'] as (PayMethod | 'split')[]).map((m) => (
              <button key={m} className={'pay ' + (method === m ? 'on' : '')} onClick={() => {
                setMethod(m as PayMethod)
                if (m === 'split' && !split.length) setSplit([{ method: 'cash', amount: total }])
                if (m === 'installment') setInst({ months: 12, down: round2(total * 0.3) })
              }}>{m === 'split' ? 'دفع مقسّم' : methodLabel(m)}</button>
            ))}
          </div>

          {method === 'cash' && (
            <div className="form">
              <Field label="المبلغ المستلم"><input className="inp num" type="number" value={paidCash} onChange={(e) => setPaidCash(Number(e.target.value))} /></Field>
              <Field label="الباقي للعميل"><input className="inp num" value={money0(Math.max(0, paidCash - total))} disabled /></Field>
            </div>
          )}
          {(method === 'bank' || method === 'card' || method === 'instapay' || method === 'wallet') && (
            <div className="field">
              <label>الحساب</label>
              <select className="sel" defaultValue={accountFor(method)} onChange={() => {}}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} — {a.type === 'cash' ? 'خزنة' : a.type === 'bank' ? 'بنك' : 'محفظة'}</option>)}
              </select>
            </div>
          )}
          {method === 'split' && (
            <div style={{ display: 'grid', gap: 8 }}>
              {split.map((s, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6 }}>
                  <select className="sel" value={s.method} onChange={(e) => setSplit(split.map((x, i) => i === idx ? { ...x, method: e.target.value as PayMethod } : x))}>
                    {(['cash', 'bank', 'instapay', 'card', 'wallet'] as PayMethod[]).map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}
                  </select>
                  <input className="inp num" type="number" value={s.amount} onChange={(e) => setSplit(split.map((x, i) => i === idx ? { ...x, amount: Number(e.target.value) } : x))} />
                  <button className="btn btn-ico" onClick={() => setSplit(split.filter((_, i) => i !== idx))}><Icon name="close" size={14} /></button>
                </div>
              ))}
              <button className="btn btn-sm" onClick={() => setSplit([...split, { method: 'cash', amount: 0 }])}><Icon name="plus" size={13} /> إضافة طريقة دفع</button>
              <div className="mut" style={{ fontSize: 12 }}>المجموع: {money0(split.reduce((a, s) => a + s.amount, 0))} من {money0(total)}</div>
            </div>
          )}
          {method === 'installment' && (
            <div className="form">
              <Field label="العميل" error={!customerId ? 'اختر عميل' : ''}>
                <select className="sel" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">اختر عميل…</option>
                  {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="عدد الشهور">
                <select className="sel" value={inst.months} onChange={(e) => setInst({ ...inst, months: Number(e.target.value) })}>
                  {[3, 6, 9, 12, 18, 24].map((m) => <option key={m} value={m}>{m} شهر</option>)}
                </select>
              </Field>
              <Field label="المقدم"><input className="inp num" type="number" value={inst.down} onChange={(e) => setInst({ ...inst, down: Number(e.target.value) })} /></Field>
              <Field label="القسط الشهري"><input className="inp num" value={money0((total - inst.down) / inst.months)} disabled /></Field>
            </div>
          )}
          <div className="hr" />
          <div className="mut" style={{ fontSize: 11.5 }}>
            ربح متوقع على الفاتورة: <b style={{ color: 'var(--gr)' }}>{money0(total - invoiceDiscount * 0 - cogs)}</b> — التكلفة {money0(cogs)}
          </div>
        </Modal>
      )}

      {lastSale && (
        <Modal title={'تم حفظ الفاتورة ' + lastSale.no} onClose={() => { setLastSale(null); focusScan() }} footer={
          <>
            <button className="btn btn-p" onClick={() => window.print()}><Icon name="print" size={15} /> طباعة</button>
            <button className="btn" onClick={() => setReceiptKind(receiptKind === 'thermal' ? 'a4' : 'thermal')}>
              {receiptKind === 'thermal' ? 'نسخة A4' : 'نسخة 80mm'}
            </button>
            <button className="btn" onClick={() => {
              const text = `${db.settings.storeName}%0Aفاتورة ${lastSale.no}%0Aالإجمالي: ${lastSale.total} ${currency}%0Aشكرًا لتعاملكم معنا`
              window.open('https://wa.me/?text=' + text, '_blank')
            }}>واتساب</button>
            <button className="btn" onClick={() => { setLastSale(null); focusScan() }}>إغلاق</button>
          </>
        }>
          <div className="no-print" style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <Seg value={receiptKind} onChange={setReceiptKind} options={[{ v: 'thermal', l: 'حراري 80mm' }, { v: 'a4', l: 'A4' }]} />
          </div>
          <Receipt sale={lastSale} kind={receiptKind} />
        </Modal>
      )}

      {holdOpen && (
        <Modal title="فواتير معلقة" onClose={() => setHoldOpen(false)}>
          {db.sales.filter((s) => s.status === 'held').map((s) => (
            <div className="row" key={s.id}>
              <span>{s.no} · {s.items.length} صنف · {fmtDate(s.at)}</span>
              <span style={{ display: 'flex', gap: 6 }}>
                <b>{money0(s.total)}</b>
                <button className="btn btn-sm btn-p" onClick={() => resume(s)}>استرجاع</button>
              </span>
            </div>
          ))}
          {!db.sales.some((s) => s.status === 'held') && <Empty title="مفيش فواتير معلقة" />}
        </Modal>
      )}

      {refundOpen && (
        <Modal title="مرتجع / استبدال" onClose={() => setRefundOpen(false)}>
          <div className="mut" style={{ fontSize: 12, marginBottom: 8 }}>اختار فاتورة من آخر 20 فاتورة لعمل مرتجع كامل.</div>
          {db.sales.filter((s) => s.status === 'completed').slice(-20).reverse().map((s) => (
            <div className="row" key={s.id}>
              <span>{s.no} · {fmtDate(s.at)} · {s.items.length} صنف</span>
              <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <b>{money0(s.total)}</b>
                <button className="btn btn-sm btn-r" onClick={() => {
                  commit((d) => refundSale(d, s.id, user!.id))
                  setRefundOpen(false)
                  toast('تم تسجيل المرتجع وإرجاع القطع للمخزون')
                }}>مرتجع</button>
              </span>
            </div>
          ))}
        </Modal>
      )}

      {shiftOpen && (
        <Modal title={openShift ? 'إغلاق الوردية' : 'فتح وردية جديدة'} onClose={() => setShiftOpen(false)} footer={
          <>
            <button className="btn btn-p" onClick={openShift ? closeShift : openNewShift}>{openShift ? 'تأكيد الإغلاق' : 'فتح الوردية'}</button>
            <button className="btn" onClick={() => setShiftOpen(false)}>إلغاء</button>
          </>
        }>
          {openShift ? (
            <>
              <div className="row"><span className="mut">فتح الوردية</span><span>{fmtDate(openShift.openedAt)} · {fmtTime(openShift.openedAt)}</span></div>
              <div className="row"><span className="mut">رصيد بداية الوردية</span><span>{money0(openShift.openingCash)}</span></div>
              <div className="field" style={{ marginTop: 10 }}>
                <label>النقدية الفعلية في الدرج (جرد)</label>
                <input className="inp num" type="number" value={countCash} onChange={(e) => setCountCash(Number(e.target.value))} />
              </div>
            </>
          ) : (
            <div className="field">
              <label>رصيد بداية الوردية</label>
              <input className="inp num" type="number" value={countCash} onChange={(e) => setCountCash(Number(e.target.value))} />
            </div>
          )}
        </Modal>
      )}
    </>
  )
}

export function Receipt({ sale, kind }: { sale: Sale; kind: 'thermal' | 'a4' }) {
  const { db } = useStore()
  const cu = db.customers.find((c) => c.id === sale.customerId)
  const st = db.settings
  return (
    <div className="receipt" style={kind === 'a4' ? { width: 520 } : undefined}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h4>{st.storeName}</h4>
          <div className="c">{st.legalName}</div>
          <div className="c">{st.address}</div>
          <div className="c">{st.phone1} · {st.phone2}</div>
          {st.taxNo && <div className="c">س.ت: {st.taxNo}</div>}
        </div>
        <div className="qrbox" dangerouslySetInnerHTML={{ __html: qrSVG(`https://iphonehome.eg/i/${sale.no}`, { size: 64 }) }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginTop: 6 }}>
        <span>فاتورة: {sale.no}</span><span>{fmtDate(sale.at)} {fmtTime(sale.at)}</span>
      </div>
      {cu && <div style={{ fontSize: 10.5 }}>العميل: {cu.name} · {cu.phone}</div>}
      <table>
        <thead><tr><th style={{ textAlign: 'start' }}>الصنف</th><th>كمية</th><th>سعر</th><th style={{ textAlign: 'end' }}>إجمالي</th></tr></thead>
        <tbody>
          {sale.items.map((i, idx) => (
            <tr key={idx}>
              <td style={{ textAlign: 'start' }}>{i.name}{i.imei ? <div style={{ fontSize: 9, color: '#777' }}>IMEI {i.imei}</div> : null}</td>
              <td style={{ textAlign: 'center' }}>{i.qty}</td>
              <td style={{ textAlign: 'center' }}>{i.price}</td>
              <td style={{ textAlign: 'end' }}>{i.price * i.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tot"><span>الإجمالي الفرعي</span><span>{sale.subtotal}</span></div>
      {sale.lineDiscount > 0 && <div className="tot"><span>خصم أصناف</span><span>-{sale.lineDiscount}</span></div>}
      {sale.invoiceDiscount > 0 && <div className="tot"><span>خصم الفاتورة</span><span>-{sale.invoiceDiscount}</span></div>}
      {sale.tax > 0 && <div className="tot"><span>ضريبة {sale.taxRate}%</span><span>{sale.tax}</span></div>}
      <div className="tot grand"><span>الإجمالي</span><span>{sale.total} {st.currency}</span></div>
      {sale.payments.map((p, i) => <div className="tot" key={i}><span>{methodLabel(p.method)}</span><span>{p.amount}</span></div>)}
      {sale.planId && <div style={{ fontSize: 10.5, marginTop: 4 }}>تقسيط — عقد رقم {db.plans.find((p) => p.id === sale.planId)?.no}</div>}
      <div className="c" style={{ marginTop: 8 }}>{st.receiptFooter}</div>
      <div className="c" style={{ marginTop: 2, fontSize: 9 }}>باركود الفاتورة</div>
      <div style={{ marginTop: 2 }} dangerouslySetInnerHTML={{ __html: barcodeSVG(sale.no, { height: 40 }) }} />
      <div className="c mono" style={{ fontSize: 8.5 }}>{barcodeDigits(sale.no)}</div>
    </div>
  )
}
