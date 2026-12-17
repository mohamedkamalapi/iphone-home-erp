import React, { useState } from 'react'
import { useStore } from '../state/store'
import { AppleLogo, Icon } from '../components/icons'
import { Field } from '../components/ui'

const DEMO = [
  ['ahmed@iphonehome.eg', 'owner123', 'صاحب المحل'],
  ['mona@iphonehome.eg', 'manager123', 'مدير'],
  ['kareem@iphonehome.eg', 'cashier123', 'كاشير'],
  ['tarek@iphonehome.eg', 'tech123', 'فني صيانة'],
  ['hala@iphonehome.eg', 'acc123', 'محاسب'],
]

export default function Login() {
  const { login, db, toast } = useStore()
  const [email, setEmail] = useState('ahmed@iphonehome.eg')
  const [password, setPassword] = useState('owner123')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr('اكتب بريد إلكتروني صحيح')
    if (password.length < 5) return setErr('كلمة المرور قصيرة')
    setBusy(true)
    setTimeout(() => {
      const r = login(email, password)
      setBusy(false)
      if (!r.ok) setErr(r.error || 'فشل الدخول')
      else toast('أهلًا بيك في ' + db.settings.storeName)
    }, 220)
  }

  return (
    <div className="login">
      <form className="box" onSubmit={submit}>
        <div style={{ display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 18, display: 'grid', placeItems: 'center', background: 'linear-gradient(160deg,#3A3A3C,#141416)', border: '1px solid var(--line)' }}>
            <AppleLogo size={30} color="#F5F5F7" />
          </div>
        </div>
        <h1>{db.settings.storeName}</h1>
        <p>نظام إدارة محل الموبايلات — دخول الموظفين</p>

        <div className="form" style={{ gridTemplateColumns: '1fr' }}>
          <Field label="البريد الإلكتروني" error={err && !email.includes('@') ? err : ''}>
            <input className="inp" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@iphonehome.eg" autoComplete="username" />
          </Field>
          <Field label="كلمة المرور" error={err}>
            <input className="inp" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete="current-password" />
          </Field>
        </div>

        <button className="btn btn-p" type="submit" disabled={busy} style={{ width: '100%', marginTop: 14, justifyContent: 'center', height: 42 }}>
          {busy ? 'جاري الدخول…' : <><Icon name="lock" size={15} /> دخول</>}
        </button>

        <div className="demo">
          <div style={{ marginTop: 6 }}>حسابات تجريبية (اضغط للدخول السريع):</div>
          {DEMO.map(([em, pw, label]) => (
            <button key={em} type="button" onClick={() => { setEmail(em); setPassword(pw); setErr('') }}>
              <span>{label} · {em}</span><span className="mono">{pw}</span>
            </button>
          ))}
        </div>
      </form>
    </div>
  )
}
