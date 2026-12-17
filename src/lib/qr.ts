import qrcode from 'qrcode-generator'

/** SVG QR code (dark on light) for receipts, repair tickets and contracts. */
export function qrSVG(text: string, opts: { size?: number; margin?: number; dark?: string } = {}) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  const m = opts.margin ?? 0
  const total = n + m * 2
  let path = ''
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) path += `M${c + m} ${r + m}h1v1h-1z`
    }
  }
  const size = opts.size || 96
  return (
    `<svg viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img">` +
    `<rect width="${total}" height="${total}" fill="#fff"/>` +
    `<path d="${path}" fill="${opts.dark || '#0B0B0D'}"/></svg>`
  )
}

export const qrDataURL = (text: string, size = 128) =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(qrSVG(text, { size }))
