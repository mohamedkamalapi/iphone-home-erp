import React, { useRef, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Field, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { uid } from '../lib/format'
import { downloadBlob } from '../lib/export'
import { audit } from '../lib/posting'
import { isStandalone, triggerInstall } from '../lib/install'

export default function Settings() {
  const { db, commit, user, toast, resetDemo, exportJSON, importJSON } = useStore()
  const [s, setS] = useState({ ...db.settings })
  const [branch, setBranch] = useState({ name: '', address: '', phone: '' })
  const [instSteps, setInstSteps] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const saveSettings = () => {
    commit((d) => {
      Object.assign(d.settings, s)
      audit(d, user!.id, 'update', 'settings', 'settings', 'تعديل إعدادات المحل')
    })
    toast('تم حفظ الإعدادات')
  }

  const onLogo = (f: File | null) => {
    if (!f) return
    const r = new FileReader()
    r.onload = () => setS({ ...s, logoDataUrl: String(r.result) })
    r.readAsDataURL(f)
  }

  const installApp = async () => {
    const r = await triggerInstall()
    if (r === 'prompted') toast('اتفضل ثبّت التطبيق من الرسالة اللي ظهرت')
    else if (r === 'installed') toast('التطبيق متثبت بالفعل على الجهاز')
    else setInstSteps(true)
  }

  const backup = () => {
    downloadBlob('iphone-home-backup-' + new Date().toISOString().slice(0, 10) + '.json', new Blob([exportJSON()], { type: 'application/json' }))
    toast('تم تنزيل النسخة الاحتياطية')
  }

  const restore = (f: File | null) => {
    if (!f) return
    const r = new FileReader()
    r.onload = () => {
      const ok = importJSON(String(r.result))
      if (!ok) toast('الملف غير صالح', 'err')
    }
    r.readAsText(f)
  }

  return (
    <>
      <PageHead title="الإعدادات" sub="بيانات المحل · القوالب · الضريبة · الفروع · النسخ الاحتياطي">
        <button className="btn btn-p" onClick={saveSettings}><Icon name="check" size={15} /> حفظ الإعدادات</button>
      </PageHead>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="بيانات المحل">
          <div className="form">
            <Field label="اسم المحل"><input className="inp" value={s.storeName} onChange={(e) => setS({ ...s, storeName: e.target.value })} /></Field>
            <Field label="الاسم القانوني"><input className="inp" value={s.legalName} onChange={(e) => setS({ ...s, legalName: e.target.value })} /></Field>
            <Field label="العنوان" full><input className="inp" value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} /></Field>
            <Field label="تليفون 1"><input className="inp" value={s.phone1} onChange={(e) => setS({ ...s, phone1: e.target.value })} /></Field>
            <Field label="تليفون 2"><input className="inp" value={s.phone2} onChange={(e) => setS({ ...s, phone2: e.target.value })} /></Field>
            <Field label="الرقم الضريبي"><input className="inp" value={s.taxNo} onChange={(e) => setS({ ...s, taxNo: e.target.value })} /></Field>
          </div>
        </Card>

        <Card title="الشعار (Logo)">
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 84, height: 84, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'var(--s2)', border: '1px solid var(--line)', overflow: 'hidden' }}>
              {s.logoDataUrl ? <img src={s.logoDataUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Icon name="apple" size={34} />}
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => onLogo(e.target.files?.[0] || null)} />
              <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={14} /> رفع شعار</button>
              {s.logoDataUrl && <button className="btn btn-sm" onClick={() => setS({ ...s, logoDataUrl: undefined })}>إزالة</button>}
              <span className="mut" style={{ fontSize: 11 }}>يظهر في الفواتير والملصقات والتقارير</span>
            </div>
          </div>
          <div className="hr" />
          <div className="form">
            <Field label="العملة"><input className="inp" value={s.currency} onChange={(e) => setS({ ...s, currency: e.target.value })} /></Field>
            <Field label="نسبة الضريبة %"><input className="inp num" type="number" value={s.taxRate} onChange={(e) => setS({ ...s, taxRate: Number(e.target.value) })} /></Field>
            <Field label="تفعيل الضريبة">
              <select className="sel" value={s.taxEnabled ? '1' : '0'} onChange={(e) => setS({ ...s, taxEnabled: e.target.value === '1' })}>
                <option value="0">معطلة</option><option value="1">مفعلة (VAT)</option>
              </select>
            </Field>
            <Field label="مقاس الملصق">
              <select className="sel" value={s.labelSize} onChange={(e) => setS({ ...s, labelSize: e.target.value as any })}>
                <option value="50x30">50 × 30 مم</option><option value="40x25">40 × 25 مم</option>
              </select>
            </Field>
          </div>
        </Card>
      </div>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="المظهر واللغة">
          <div className="form">
            <Field label="الثيم">
              <select className="sel" value={s.theme} onChange={(e) => { setS({ ...s, theme: e.target.value as any }); commit((d) => { d.settings.theme = e.target.value as any }) }}>
                <option value="dark">غامق (Space Black)</option><option value="light">فاتح (Silver)</option><option value="auto">تلقائي حسب النظام</option>
              </select>
            </Field>
            <Field label="اللغة">
              <select className="sel" value={s.lang} onChange={(e) => setS({ ...s, lang: e.target.value as any })}>
                <option value="ar">العربية (RTL)</option><option value="en">English</option>
              </select>
            </Field>
            <Field label="بادئة الباركود"><input className="inp" value={s.barcodePrefix} onChange={(e) => setS({ ...s, barcodePrefix: e.target.value })} /></Field>
            <Field label="حد التنبيه الافتراضي"><input className="inp num" type="number" value={s.lowStockDefault} onChange={(e) => setS({ ...s, lowStockDefault: Number(e.target.value) })} /></Field>
            <Field label="تذييل الفاتورة" full><textarea className="ta" value={s.receiptFooter} onChange={(e) => setS({ ...s, receiptFooter: e.target.value })} /></Field>
          </div>
        </Card>

        <Card title="الفروع">
          {db.branches.map((b) => (
            <div className="row" key={b.id}>
              <span>{b.name}<div className="mut" style={{ fontSize: 11 }}>{b.address} · {b.phone}</div></span>
              <Tag tone={b.id === 'b-1' ? 'gr' : ''}>{b.id === 'b-1' ? 'رئيسي' : 'فرع'}</Tag>
            </div>
          ))}
          <div className="hr" />
          <div className="form">
            <Field label="اسم الفرع"><input className="inp" value={branch.name} onChange={(e) => setBranch({ ...branch, name: e.target.value })} /></Field>
            <Field label="التليفون"><input className="inp" value={branch.phone} onChange={(e) => setBranch({ ...branch, phone: e.target.value })} /></Field>
            <Field label="العنوان" full><input className="inp" value={branch.address} onChange={(e) => setBranch({ ...branch, address: e.target.value })} /></Field>
          </div>
          <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => {
            if (!branch.name.trim()) return toast('اكتب اسم الفرع', 'err')
            commit((d) => d.branches.push({ id: uid('b'), ...branch }))
            setBranch({ name: '', address: '', phone: '' })
            toast('تم إضافة الفرع')
          }}><Icon name="plus" size={13} /> إضافة فرع</button>
        </Card>
      </div>

      <Card title="التطبيق" style={{ marginBottom: 12 }}>
        <div className="row">
          <span>
            <b>تحميل التطبيق</b>
            <div className="mut" style={{ fontSize: 11.5 }}>ثبّت النظام على الشاشة الرئيسية ويفتح زي أي تطبيق، من غير متصفح.</div>
          </span>
          <button className="btn btn-p btn-sm" onClick={installApp}>
            <Icon name="download" size={14} /> {isStandalone() ? 'متثبت' : 'تحميل التطبيق'}
          </button>
        </div>
        {instSteps && (
          <div className="mut" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.9 }}>
            على الآيفون (Safari): زرار المشاركة ← «إضافة إلى الشاشة الرئيسية» ← إضافة.
            <br />
            على أندرويد (Chrome): قائمة ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».
          </div>
        )}
      </Card>

      <Card title="النسخ الاحتياطي والبيانات">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={backup}><Icon name="download" size={15} /> تنزيل نسخة JSON</button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Icon name="upload" size={15} /> استيراد نسخة
            <input type="file" accept="application/json" style={{ display: 'none' }} onChange={(e) => restore(e.target.files?.[0] || null)} />
          </label>
          <button className="btn btn-r" onClick={() => { if (confirm('إعادة تعيين بيانات الديمو؟ كل التعديلات الحالية هتتمسح.')) resetDemo() }}>
            <Icon name="refresh" size={15} /> إعادة تعيين الديمو
          </button>
        </div>
        <div className="hr" />
        <div className="mut" style={{ fontSize: 12 }}>
          البيانات محفوظة على السيرفر (Supabase) وبتتزامن بين كل الأجهزة، وفيه نسخة محلية على الجهاز بتشتغل لو النت قطع.
          الدخول بحساب الموظف على السيرفر، وكل محل بياناته معزولة لوحده.
        </div>
        <div className="hr" />
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 12 }}>
          <span>الفواتير: <b>{db.sales.length}</b></span>
          <span>المنتجات: <b>{db.products.length}</b></span>
          <span>النسخ: <b>{db.variants.length}</b></span>
          <span>العملاء: <b>{db.customers.length}</b></span>
          <span>تذاكر الصيانة: <b>{db.repairs.length}</b></span>
          <span>القيود: <b>{db.journal.length}</b></span>
        </div>
      </Card>
    </>
  )
}
