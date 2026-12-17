/* Barcode helpers: Code128B (SVG) + EAN-13 with check digit. */
const C128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
]

function encode128(text: string) {
  const vals = [104]
  for (let i = 0; i < text.length; i++) {
    let c = text.charCodeAt(i)
    if (c < 32 || c > 126) c = 63
    vals.push(c - 32)
  }
  let s = 104
  for (let j = 1; j < vals.length; j++) s += vals[j] * j
  vals.push(s % 103)
  vals.push(106)
  return vals.map((v) => C128[v]).join('')
}

export function barcodeSVG(text: string, opts: { height?: number; dark?: string } = {}) {
  const pattern = encode128(String(text))
  let x = 0
  let bars = ''
  for (let i = 0; i < pattern.length; i++) {
    const w = parseInt(pattern[i], 10)
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="100"/>`
    x += w
  }
  const pad = 6
  const total = x + pad * 2
  const h = opts.height || 100
  const dark = opts.dark || '#0B0B0D'
  return (
    `<svg viewBox="0 0 ${total} ${h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img">` +
    `<g fill="${dark}" transform="translate(${pad},0)">${bars}</g></svg>`
  )
}

export const barcodeDigits = (code: string) => String(code).replace(/(.{4})/g, '$1 ').trim()

/** EAN-13 check digit */
export function ean13Check(base12: string) {
  const d = base12.padStart(12, '0').slice(0, 12)
  let s = 0
  for (let i = 0; i < 12; i++) s += Number(d[i]) * (i % 2 === 0 ? 1 : 3)
  return String((10 - (s % 10)) % 10)
}

export function makeEAN(prefix = '20') {
  const body = prefix + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 90) + 10)
  const base = body.slice(0, 12)
  return base + ean13Check(base)
}

export function makeBarcode(prefix = '20') {
  // 13 digit numeric barcode, unique enough for a single shop
  return makeEAN(prefix)
}
