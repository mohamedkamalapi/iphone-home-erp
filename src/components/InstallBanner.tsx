import React, { useEffect, useState } from 'react'
import { AppleLogo, Icon } from './icons'
import { dismissInstall, installDismissed, isIOS, isStandalone, promptAvailable, triggerInstall } from '../lib/install'

/** floating invite at the top of the page: install the app on the home screen */
export default function InstallBanner() {
  const [show, setShow] = useState(false)
  const [canPrompt, setCanPrompt] = useState(false)
  const [steps, setSteps] = useState(false)

  useEffect(() => {
    if (isStandalone() || installDismissed()) return
    const sync = () => setCanPrompt(promptAvailable())
    sync()
    window.addEventListener('ih-install-ready', sync)
    const t = window.setTimeout(() => setShow(true), 900)
    return () => { window.removeEventListener('ih-install-ready', sync); window.clearTimeout(t) }
  }, [])

  if (!show) return null

  const close = () => { dismissInstall(); setShow(false) }

  const act = async () => {
    const r = await triggerInstall()
    if (r === 'prompted' || r === 'installed') { dismissInstall(); setShow(false) }
    else setSteps(true)
  }

  return (
    <div className="ihb" role="region" aria-label="تحميل التطبيق">
      <div className="ihb-ico"><AppleLogo size={20} color="#fff" /></div>
      <div className="ihb-txt">
        <b>ثبّت التطبيق على شاشتك</b>
        <span>
          {steps || (isIOS() && !canPrompt)
            ? 'من Safari: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية» — يفتح بعدها زي أي تطبيق.'
            : 'دوس «تحميل التطبيق» وهيظهر على الشاشة الرئيسية.'}
        </span>
      </div>
      <button type="button" className="btn btn-p btn-sm ihb-go" onClick={act}>
        <Icon name="download" size={14} /> {steps || (isIOS() && !canPrompt) ? 'تمام' : 'تحميل التطبيق'}
      </button>
      <button type="button" className="btn btn-ico btn-sm ihb-x" onClick={close} aria-label="إغلاق"><Icon name="close" size={14} /></button>
    </div>
  )
}
