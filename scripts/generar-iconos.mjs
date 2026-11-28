// Genera los íconos de la PWA (SVG + PNG) sin dependencias: un carrito blanco sobre verde sólido.
// Uso: node scripts/generar-iconos.mjs
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const VERDE = [31, 122, 77]
const BLANCO = [255, 255, 255]

// Formas en un lienzo de 512x512 (el carrito ocupa la zona central, apta para "maskable").
const trazos = [
  { puntos: [[120, 160], [180, 160], [232, 330], [388, 330]], grosor: 26 }, // manillar y base
  { puntos: [[190, 205], [404, 205], [374, 296], [226, 296]], grosor: 22, relleno: true }, // canasto
]
const ruedas = [[262, 388, 25], [366, 388, 25]]

function distSegmento(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function dentroPoligono(px, py, pts) {
  let dentro = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

function cubierto(x, y) {
  for (const [cx, cy, r] of ruedas) if (Math.hypot(x - cx, y - cy) <= r) return true
  for (const t of trazos) {
    if (t.relleno && dentroPoligono(x, y, t.puntos)) return true
    for (let i = 0; i < t.puntos.length - 1; i++) {
      if (distSegmento(x, y, t.puntos[i], t.puntos[i + 1]) <= t.grosor / 2) return true
    }
  }
  return false
}

// escala: fracción del lienzo que ocupa el dibujo (1 = completo; menor deja margen para maskable).
function png(tam, escala) {
  const filas = []
  const ss = 3
  for (let y = 0; y < tam; y++) {
    const fila = Buffer.alloc(1 + tam * 3)
    for (let x = 0; x < tam; x++) {
      let cub = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / tam - 0.5) / escala + 0.5
          const v = ((y + (sy + 0.5) / ss) / tam - 0.5) / escala + 0.5
          if (cubierto(u * 512, v * 512)) cub++
        }
      }
      const a = cub / (ss * ss)
      for (let c = 0; c < 3; c++) fila[1 + x * 3 + c] = Math.round(VERDE[c] * (1 - a) + BLANCO[c] * a)
    }
    filas.push(fila)
  }
  return codificarPng(tam, tam, Buffer.concat(filas))
}

const tablaCrc = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = tablaCrc[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(tipo, datos) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(datos.length)
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([len, cuerpo, crc])
}
function codificarPng(ancho, alto, crudo) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(ancho, 0)
  ihdr.writeUInt32BE(alto, 4)
  ihdr[8] = 8 // profundidad
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(crudo)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function svg() {
  const trazosSvg = trazos
    .map((t) => {
      const d = 'M' + t.puntos.map((p) => p.join(' ')).join(' L') + (t.relleno ? ' Z' : '')
      return `<path d="${d}" fill="${t.relleno ? '#fff' : 'none'}" stroke="#fff" stroke-width="${t.grosor}" stroke-linecap="round" stroke-linejoin="round"/>`
    })
    .join('\n  ')
  const ruedasSvg = ruedas.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`).join('\n  ')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#1f7a4d"/>
  ${trazosSvg}
  ${ruedasSvg}
</svg>
`
}

writeFileSync('public/icon.svg', svg())
writeFileSync('public/pwa-192.png', png(192, 1))
writeFileSync('public/pwa-512.png', png(512, 1))
writeFileSync('public/maskable-512.png', png(512, 0.78))
writeFileSync('public/apple-touch-icon.png', png(180, 0.9))
console.log('Íconos generados en public/')
