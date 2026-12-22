import React, { useState } from 'react'
import { useStore } from '../state/store'
import { AppleLogo, Icon } from '../components/icons'
import { Field } from '../components/ui'

export default function Login() {
  const { login, db, toast } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) return setErr('اكتب بريد إلكتروني صحيح')
    if (password.length < 5) return setErr('كلمة المرور قصيرة')
    setBusy(true)
    const r = await login(email, password)
    setBusy(false)
    if (!r.ok) setErr(r.error || 'فشل الدخول')
    else toast('أهلًا بيك في ' + db.settings.storeName)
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
        <p>نظام إدارة محل الموبايلات — دخول صاحب المحل</p>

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

      </form>
    </div>
  )
}
