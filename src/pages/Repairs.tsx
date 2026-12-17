import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, fmtTime, money, money0, num, nowISO, round2, uid, search } from '../lib/format'
import { postRepairDelivery, audit, addMovement } from '../lib/posting'
import { qrSVG } from '../lib/qr'
import { repairTotal, repairPartsCost, statusLabel, statusTone } from '../lib/queries'
import type { Repair, RepairStatus } from '../lib/types'

const PIPELINE: RepairStatus[] = ['waiting', 'received', 'progress', 'ready', 'delivered']
const NEXT: Record<string, RepairStatus> = { waiting: 'received', received: 'progress', progress: 'ready', ready: 'delivered' }

export default function Repairs() {
  const { db, commit, user, toast, can } = useStore()
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [q, setQ] = useState('')
  const [form, setForm] = useState<any | null>(null)
  const [ticket, setTicket] = useState<Repair | null>(null)

  const rows = useMemo(() => db.repairs.filter((r) => {
    const cu = db.customers.find((c) => c.id === r.customerId)
    return search([r.no, r.device, r.imei, cu?.name, cu?.phone], q)
  }).slice().reverse(), [db, q])

  const openNew = () => setForm({
    customerId: db.customers[0]?.id || '', device: '', model: '', imei: '', issue: '', condition: '',
    estimate: 0, labor: 0, deposit: 0, technicianId: 'u-tech', parts: [], notes: '',
  })

  const save = () => {
    if (!form.device.trim() || !form.customerId) { toast('اختار العميل واكتب نوع الجهاز', 'err'); return }
    const r: Repair = {
      id: uid('rp'), no: 'REP-' + String((db.counters.repair || 0) + 1).padStart(4, '0'), at: nowISO(),
      customerId: form.customerId, device: form.device, model: form.model || form.device, imei: form.imei,
      issue: form.issue, condition: form.condition, estimate: Number(form.estimate) || 0,
      labor: Number(form.labor) || 0, deposit: Number(form.deposit) || 0, technicianId: form.technicianId,
      status: 'received', parts: form.parts, notes: form.notes,
      token: 'IH' + Math.floor(Math.random() * 900000 + 100000), paidAmount: Number(form.deposit) || 0,
      branchId: 'b-1',
    }
    commit((d) => {
      d.counters.repair = (d.counters.repair || 0) + 1
      d.repairs.push(r)
      audit(d, user!.id, 'create', 'repair', r.id, 'تذكرة صيانة ' + r.no)
    })
    setForm(null)
    setTicket(r)
    toast('تم فتح تذكرة صيانة ' + r.no)
  }

  const move = (r: Repair, to: RepairStatus) => {
    commit((d) => {
      const rr = d.repairs.find((x) => x.id === r.id)!
      rr.status = to
      if (to === 'delivered') {
        rr.deliveredAt = nowISO()
        rr.paidAmount = repairTotal(rr)
        postRepairDelivery(d, rr, user!.id)
      } else {
        audit(d, user!.id, 'status', 'repair', rr.id, `تغيير حالة ${rr.no} إلى ${statusLabel(to)}`)
      }
    })
    toast('تم تحديث حالة التذكرة إلى ' + statusLabel(to))
  }

  const addPart = (r: Repair, variantId: string) => {
    const v = db.variants.find((x) => x.id === variantId)!
    const p = db.products.find((x) => x.id === v.productId)!
    commit((d) => {
      const rr = d.repairs.find((x) => x.id === r.id)!
      const found = rr.parts.find((x) => x.variantId === variantId)
      if (found) found.qty += 1
      else rr.parts.push({ variantId, name: p.name, qty: 1, cost: v.cost })
    })
  }

  const spareParts = db.variants.filter((v) => {
    const p = db.products.find((x) => x.id === v.productId)
    return p?.categoryId === 'c-parts'
  })

  return (
    <>
      <PageHead title="الصيانة" sub={`${db.repairs.length} تذكرة · ${db.repairs.filter((r) => r.status === 'ready').length} جاهز للتسليم · ${db.repairs.filter((r) => r.status === 'progress').length} جاري`}>
        <input className="inp" style={{ width: 200 }} placeholder="بحث برقم التذكرة / IMEI" value={q} onChange={(e) => setQ(e.target.value)} />
        <Seg value={view} onChange={setView} options={[{ v: 'kanban', l: 'كانبان' }, { v: 'list', l: 'قائمة' }]} />
        {can('repairs', 'c') && <button className="btn btn-p" onClick={openNew}><Icon name="plus" size={15} /> تذكرة جديدة</button>}
      </PageHead>

      {view === 'kanban' ? (
        <div className="kan">
          {PIPELINE.map((st) => {
            const items = rows.filter((r) => r.status === st)
            return (
              <div className="kcol" key={st}>
                <h4><span>{statusLabel(st)}</span><span>{items.length}</span></h4>
                {items.map((r) => {
                  const cu = db.customers.find((c) => c.id === r.customerId)
                  return (
                    <div className="kcard" key={r.id} onClick={() => setTicket(r)}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <b style={{ fontSize: 12 }}>{r.device}</b>
                        <span className="mono mut" style={{ fontSize: 10 }}>{r.no}</span>
                      </div>
                      <div className="mut" style={{ fontSize: 10.5 }}>{cu?.name} · {r.issue.slice(0, 34)}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                        <span style={{ fontSize: 11, fontWeight: 700 }}>{money0(repairTotal(r))}</span>
                        {st !== 'delivered' && can('repairs', 'e') && (
                          <button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); move(r, NEXT[r.status]) }}>
                            {statusLabel(NEXT[r.status])}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {!items.length && <div className="mut" style={{ fontSize: 11, textAlign: 'center', padding: 10 }}>فاضي</div>}
              </div>
            )
          })}
        </div>
      ) : (
        <Card>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>التذكرة</th><th>العميل</th><th>الجهاز</th><th>العطل</th><th>الفني</th><th>التكلفة</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const cu = db.customers.find((c) => c.id === r.customerId)
                  return (
                    <tr key={r.id}>
                      <td className="mono">{r.no}</td>
                      <td>{cu?.name}</td>
                      <td>{r.device}<div className="mut" style={{ fontSize: 10.5 }}>{r.imei}</div></td>
                      <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.issue}</td>
                      <td className="mut">{db.users.find((u) => u.id === r.technicianId)?.name || '—'}</td>
                      <td className="num">{money0(repairTotal(r))}</td>
                      <td><Tag tone={statusTone(r.status)}>{statusLabel(r.status)}</Tag></td>
                      <td className="mut">{fmtDate(r.at)}</td>
                      <td><button className="btn btn-ico btn-sm" onClick={() => setTicket(r)}><Icon name="eye" size={13} /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && <Empty title="مفيش تذاكر صيانة" />}
        </Card>
      )}

      {form && (
        <Modal title="تذكرة صيانة جديدة" onClose={() => setForm(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={save}><Icon name="check" size={15} /> حفظ وطباعة التذكرة</button>
            <button className="btn" onClick={() => setForm(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="العميل">
              <select className="sel" value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
              </select>
            </Field>
            <Field label="الجهاز"><input className="inp" value={form.device} onChange={(e) => setForm({ ...form, device: e.target.value })} placeholder="آيفون 15 برو" /></Field>
            <Field label="الموديل"><input className="inp" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
            <Field label="IMEI / سيريال"><input className="inp mono" value={form.imei} onChange={(e) => setForm({ ...form, imei: e.target.value })} /></Field>
            <Field label="وصف العطل" full><textarea className="ta" value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} /></Field>
            <Field label="حالة الجهاز عند الاستلام" full><input className="inp" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} placeholder="خدوش بسيطة / شاشة سليمة" /></Field>
            <Field label="تقدير التكلفة"><input className="inp num" type="number" value={form.estimate} onChange={(e) => setForm({ ...form, estimate: Number(e.target.value) })} /></Field>
            <Field label="مصنعية"><input className="inp num" type="number" value={form.labor} onChange={(e) => setForm({ ...form, labor: Number(e.target.value) })} /></Field>
            <Field label="مقدم"><input className="inp num" type="number" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: Number(e.target.value) })} /></Field>
            <Field label="الفني">
              <select className="sel" value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })}>
                {db.users.filter((u) => u.role === 'technician' || u.role === 'owner' || u.role === 'manager').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
          </div>
        </Modal>
      )}

      {ticket && (
        <Modal title={'تذكرة ' + ticket.no} onClose={() => setTicket(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={() => window.print()}><Icon name="print" size={15} /> طباعة التذكرة</button>
            {ticket.status !== 'delivered' && can('repairs', 'e') && (
              <button className="btn btn-g" onClick={() => { move(ticket, 'delivered'); setTicket(null) }}>تسليم وتحصيل</button>
            )}
            <button className="btn" onClick={() => setTicket(null)}>إغلاق</button>
          </>
        }>
          <div className="split2">
            <div>
              <div className="row"><span className="mut">العميل</span><span>{db.customers.find((c) => c.id === ticket.customerId)?.name}</span></div>
              <div className="row"><span className="mut">الجهاز</span><span>{ticket.device}</span></div>
              <div className="row"><span className="mut">IMEI</span><span className="mono">{ticket.imei || '—'}</span></div>
              <div className="row"><span className="mut">العطل</span><span style={{ maxWidth: 220, textAlign: 'end' }}>{ticket.issue}</span></div>
              <div className="row"><span className="mut">الحالة</span><Tag tone={statusTone(ticket.status)}>{statusLabel(ticket.status)}</Tag></div>
              <div className="row"><span className="mut">الفني</span><span>{db.users.find((u) => u.id === ticket.technicianId)?.name}</span></div>
              <div className="row"><span className="mut">التقدير + مصنعية</span><span>{money0(ticket.estimate)} + {money0(ticket.labor)}</span></div>
              <div className="row"><span className="mut">المقدم</span><span>{money0(ticket.deposit)}</span></div>
              <div className="row"><span className="mut">تكلفة قطع الغيار</span><span>{money0(repairPartsCost(ticket))}</span></div>
              <div className="row"><span className="mut">المتبقي عند التسليم</span><b>{money0(repairTotal(ticket) - ticket.deposit)}</b></div>
            </div>
            <div>
              <b style={{ fontSize: 12.5 }}>قطع الغيار المستخدمة</b>
              <div style={{ marginTop: 6 }}>
                {ticket.parts.map((p) => (
                  <div className="row" key={p.variantId}>
                    <span>{p.name} × {p.qty}</span><span className="mut">{money0(p.cost * p.qty)}</span>
                  </div>
                ))}
                {!ticket.parts.length && <div className="mut" style={{ fontSize: 12 }}>مفيش قطع مستخدمة</div>}
              </div>
              {can('repairs', 'e') && ticket.status !== 'delivered' && (
                <select className="sel" style={{ marginTop: 8 }} value="" onChange={(e) => { if (e.target.value) addPart(ticket, e.target.value) }}>
                  <option value="">+ إضافة قطعة غيار…</option>
                  {spareParts.map((v) => (
                    <option key={v.id} value={v.id}>{db.products.find((p) => p.id === v.productId)?.name} — {money0(v.cost)}</option>
                  ))}
                </select>
              )}
              <div className="hr" />
              <b style={{ fontSize: 12.5 }}>تذكرة العميل (QR للتتبع)</b>
              <div className="qrbox" style={{ marginTop: 6 }} dangerouslySetInnerHTML={{ __html: qrSVG('https://iphonehome.eg/t/' + ticket.token, { size: 110 }) }} />
              <div className="mono mut" style={{ fontSize: 11 }}>{ticket.token}</div>
              <div className="mut" style={{ fontSize: 11, marginTop: 4 }}>{fmtDate(ticket.at)} · {fmtTime(ticket.at)}</div>
            </div>
          </div>
          {ticket.status !== 'delivered' && (
            <>
              <div className="hr" />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['waiting', 'received', 'progress', 'ready', 'cancelled', 'unrepairable'] as RepairStatus[]).map((st) => (
                  <button key={st} className={'btn btn-sm ' + (ticket.status === st ? 'btn-p' : '')} onClick={() => { move(ticket, st); setTicket({ ...ticket, status: st }) }}>{statusLabel(st)}</button>
                ))}
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
