import React, { useEffect, useState } from 'react'
import { AppleLogo, Icon } from './icons'
import { dismissInstall, installDismissed, isIOS, isStandalone, promptAvailable, triggerInstall } from '../lib/install'
import InstallSheet from './InstallSheet'

/** floating invite at the top of the page: install the app on the home screen */
export default function InstallBanner() {
  const [show, setShow] = useState(false)
  const [canPrompt, setCanPrompt] = useState(false)
  const [sheet, setSheet] = useState(false)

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
    if (!promptAvailable()) { setSheet(true); return }   // no native prompt: show the steps at once
    const r = await triggerInstall()
    if (r === 'accepted' || r === 'installed') { dismissInstall(); setShow(false) }
    else setSheet(true)   // no prompt, or the prompt was closed -> always show the real steps
  }

  return (
    <div className="ihb" role="region" aria-label="تحميل التطبيق">
      <div className="ihb-ico"><AppleLogo size={20} color="#fff" /></div>
      <div className="ihb-txt">
        <b>ثبّت التطبيق على شاشتك</b>
        <span>
          {canPrompt
            ? 'دوس «تحميل التطبيق» وهيظهر على الشاشة الرئيسية.'
            : isIOS()
              ? 'من Safari: مشاركة ← «إضافة إلى الشاشة الرئيسية» — دوس «الخطوات» لو حابب التفاصيل.'
              : 'دوس «تحميل التطبيق» وهيظهرلك خطوات التثبيت على جهازك.'}
        </span>
      </div>
      <button type="button" className="btn btn-p btn-sm ihb-go" onClick={act}>
        <Icon name="download" size={14} /> {canPrompt ? 'تحميل التطبيق' : isIOS() ? 'خطوات التثبيت' : 'تحميل التطبيق'}
      </button>
      <button type="button" className="btn btn-ico btn-sm ihb-x" onClick={close} aria-label="إغلاق"><Icon name="close" size={14} /></button>
      {sheet && <InstallSheet onClose={() => { setSheet(false); dismissInstall(); setShow(false) }} />}
    </div>
  )
}
