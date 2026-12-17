import React from 'react'

const P: Record<string, string> = {
  dashboard: 'M3 13h8V3H3v10Zm10 8h8V11h-8v10ZM3 21h8v-6H3v6Zm10-12h8V3h-8v6Z',
  pos: 'M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2M3 7h18v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm9 5v4m-4 4h8',
  scan: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16',
  products: 'M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Zm-9 5.5L3.6 8.9M12 14l8.4-5.1M12 14v7',
  inventory: 'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 12l9 4.5L21 12M3 16.5 12 21l9-4.5',
  suppliers: 'M3 7h10v9H3V7Zm10 3h4l3 3v3h-7v-6ZM6.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  purchases: 'M3 4h2l2.5 11h10L20 7H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  customers: 'M16 20v-1.5c0-2-1.8-3.5-4-3.5H7c-2.2 0-4 1.5-4 3.5V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.5 9v-1.5c0-1.6-1-2.9-2.5-3.4M15 4.2a3.5 3.5 0 0 1 0 6.6',
  installments: 'M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 8h3v3H9v-3Z',
  repairs: 'M14.5 5.5a4 4 0 0 1 5 5L11 19l-3.5.5L8 16l6.5-10.5ZM4 20l3-3',
  accounts: 'M3 8V6a1 1 0 0 1 1-1h13l4 3v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8Zm0 0h14M16 12h3',
  expenses: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6M9 16h3',
  reports: 'M4 20V4m0 16h16M8 16V9m4 7V6m4 10v-4',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5c0-.6-.1-1.1-.2-1.6l1.7-1.3-2-3.4-2 .8c-.8-.7-1.7-1.2-2.7-1.5L14.5 2h-4l-.3 2c-1 .3-1.9.8-2.7 1.5l-2-.8-2 3.4 1.7 1.3a8 8 0 0 0 0 3.2L3.5 14l2 3.4 2-.8c.8.7 1.7 1.2 2.7 1.5l.3 2h4l.3-2c1-.3 1.9-.8 2.7-1.5l2 .8 2-3.4-1.7-1.3c.1-.5.2-1 .2-1.7Z',
  users: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-7 9v-1c0-2.5 2-4.5 4.5-4.5h5c2.5 0 4.5 2 4.5 4.5v1',
  audit: 'M12 8v5l3 2M4.5 12a7.5 7.5 0 1 0 15 0 7.5 7.5 0 0 0-15 0Zm15 5.5L21 21',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  print: 'M7 8V3h10v5M7 18H5a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M7 14h10v7H7v-7Z',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M4 19h16',
  check: 'M4 12.5 9 18l11-11',
  trash: 'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13',
  edit: 'M4 20h4l10-10-4-4L4 16v4Zm10-14 4 4',
  apple: 'M16.36 12.9c.02 2.5 2.2 3.34 2.23 3.36-.02.06-.35 1.2-1.16 2.37-.7 1.02-1.43 2.03-2.58 2.05-1.13.02-1.49-.67-2.78-.67-1.29 0-1.69.65-2.76.69-1.11.04-1.95-1.09-2.66-2.1-1.44-2.09-2.55-5.9-1.06-8.48.74-1.28 2.06-2.09 3.49-2.11 1.09-.02 2.11.73 2.78.73.66 0 1.9-.9 3.2-.77.55.02 2.09.22 3.08 1.66-.08.05-1.84 1.07-1.78 3.27M14.2 3.9c.59-.71 1.01-1.7.9-2.69-.87.04-1.92.58-2.53 1.29-.55.63-1.03 1.64-.9 2.61.97.08 1.95-.5 2.53-1.21',
  bell: 'M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7M10.3 20a2 2 0 0 0 3.4 0',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-14v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  up: 'M12 19V5m0 0-6 6m6-6 6 6',
  down: 'M12 5v14m0 0 6-6m-6 6-6-6',
  barcode: 'M4 5v14m3-14v14m3-9v9m3-14v14m3-14v9m3-9v14',
  filter: 'M4 6h16M7 12h10M10 18h4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4',
  logout: 'M15 12H4m0 0 3-3m-3 3 3 3m5-9h6a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-6',
  alert: 'M12 4 3 20h18L12 4Zm0 5v6m0 3v.5',
  qr: 'M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 3h2m2 0h2v3h-3m-3 0h1',
  tag: 'M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Zm4.5-4.5h.01',
  cash: 'M3 7h18v10H3V7Zm9 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  card: 'M3 7h18v10H3V7Zm0 4h18M7 15h3',
  transfer: 'M4 8h13l-3-3m3 3-3 3M20 16H7l3 3m-3-3 3-3',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm10 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  chevron: 'm9 6 6 6-6 6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9c0-3 3-5 7-5s7 2 7 5',
  lock: 'M6 11h12v9H6v-9Zm3 0V7a3 3 0 0 1 6 0v4',
  upload: 'M12 17V5m0 0 4 4m-4-4-4 4M4 21h16',
  history: 'M4 12a8 8 0 1 0 8-8 8 8 0 0 0-6.9 4M4 4v4h4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M11 12h1v5h1',
}

export function Icon({ name, size = 18, className = '', style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const d = P[name] || P.info
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}
      strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export function AppleLogo({ size = 30, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d={P.apple} />
    </svg>
  )
}
