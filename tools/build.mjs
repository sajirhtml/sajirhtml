// Draws every piece of pixel art on the profile.  Run:  node tools/build.mjs
import { mkdirSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'pixel')
mkdirSync(OUT, { recursive: true })

const C = {
  night: '#0e0a24', ink: '#080517', navy: '#1a1040', plum: '#33165a', dusk: '#5c1f6e',
  berry: '#96286e', rose: '#d6456a', peach: '#ff8a5c',
  pink: '#ff4d8d', orange: '#ff8a3d', yellow: '#ffd166', cyan: '#3ee6e0',
  violet: '#8b5cf6', cream: '#fff4e0', lilac: '#b8a9e6',
}

// ---------------------------------------------------------------- pixel canvas
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  '>': '10000 01000 00100 00010 00100 01000 10000', '-': '00000 00000 00000 11111 00000 00000 00000',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
}
const textWidth = (s, scale = 1) => (s.length * 6 - 1) * scale

class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null) }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y)
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c
  }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c) }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.8) this.set(cx + x, cy + y, typeof c === 'function' ? c(x, y) : c)
    }
  }
  circle(cx, cy, r, c) {
    for (let a = 0; a < 360; a += 4) this.set(cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180), c)
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c)
  }
  sprite(rows, palette, x, y) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (palette[ch]) this.set(x + i, y + j, palette[ch]) }))
  }
  text(str, x, y, c, scale = 1) {
    [...str].forEach((ch, n) => {
      const glyph = FONT[ch]
      if (!glyph) throw new Error(`no pixel glyph for "${ch}"`)
      glyph.split(' ').forEach((row, j) => [...row].forEach((bit, i) => {
        if (bit === '1') this.rect(x + (n * 6 + i) * scale, y + j * scale, scale, scale, c)
      }))
    })
  }
  flipped() {
    const out = new Pix(this.w, this.h)
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.d[y * this.w + x] = this.get(this.w - 1 - x, y)
    return out
  }
  // One <path> per colour, merging horizontal runs, so files stay small.
  svg() {
    const byColor = new Map()
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w;) {
        const c = this.get(x, y)
        let n = 1
        while (x + n < this.w && this.get(x + n, y) === c) n++
        if (c) byColor.set(c, (byColor.get(c) || '') + `M${x} ${y}h${n}v1h-${n}z`)
        x += n
      }
    }
    return [...byColor].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')
  }
}

let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const checker = (x, y) => (x + y) % 2 === 0

function gradient(pix, bands, x0 = 0, width = pix.w) {
  // bands: [[startY, colour], ...] with a dithered edge between neighbours
  bands.forEach(([y0, colour], i) => {
    const y1 = bands[i + 1]?.[0] ?? pix.h
    pix.rect(x0, y0, width, y1 - y0, colour)
    if (i) {
      const above = bands[i - 1][1]
      for (let x = x0; x < x0 + width; x++) {
        if (checker(x, y0)) pix.set(x, y0, above)
        if (x % 4 === 0) pix.set(x, y0 + 1, above)
        if (x % 4 === 2) pix.set(x, y0 - 1, colour)
      }
    }
  })
}

function ringedPlanet(pix, cx, cy, r, ringA, ringB) {
  const tilt = -0.28
  const stripes = ['#ffe29a', C.yellow, '#ffab45', C.orange, '#ff6a5c', C.pink, '#d83c93', C.orange, C.yellow, C.pink, '#a8328c']
  const shade = {
    '#ffe29a': '#e0a85c', [C.yellow]: '#d99a45', '#ffab45': '#c9702f', [C.orange]: '#b9532f',
    '#ff6a5c': '#a93a55', [C.pink]: '#a52a6c', '#d83c93': '#84246c', '#a8328c': '#5e1d63',
  }
  const ring = (front) => {
    for (let y = -ringA; y <= ringA; y++) for (let x = -ringA - 2; x <= ringA + 2; x++) {
      const u = x * Math.cos(tilt) + y * Math.sin(tilt)
      const v = -x * Math.sin(tilt) + y * Math.cos(tilt)
      const e = (u / ringA) ** 2 + (v / ringB) ** 2
      if (e > 1 || e < 0.5 || (v >= 0) !== front) continue
      if (e > 0.74 && e < 0.8) continue // gap between the two rings
      pix.set(cx + x, cy + y, e > 0.9 ? C.violet : e > 0.8 ? C.cyan : e > 0.62 ? '#c9fbf7' : '#57b9d8')
    }
  }
  ring(false)
  pix.disc(cx, cy, r, (x, y) => {
    const band = Math.min(stripes.length - 1, Math.max(0, Math.floor((y + x * 0.22 + r) / (2 * r) * stripes.length)))
    const colour = stripes[band]
    const dark = x * 0.65 + y * 0.75
    if (dark > r * 0.55 || (dark > r * 0.35 && checker(x, y))) return shade[colour]
    if (x * x + y * y < r * r && -x * 0.65 - y * 0.75 > r * 0.72) return C.cream
    return colour
  })
  ring(true)
}

function sparkle(pix, x, y, c) {
  pix.set(x, y, C.cream)
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pix.set(x + dx, y + dy, c)
}

function write(name, svg) {
  writeFileSync(join(OUT, name), svg)
  console.log(name.padEnd(22), (statSync(join(OUT, name)).size / 1024).toFixed(1), 'KB')
}
const STILL = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}'
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"

// ---------------------------------------------------------------- vehicles
function wheel(p, x, y, r) {
  p.disc(x, y, r, C.ink)
  p.circle(x, y, r, C.lilac)
  p.line(x - r + 1, y, x + r - 1, y, '#6d5f9e')
  p.line(x, y - r + 1, x, y + r - 1, '#6d5f9e')
  p.set(x, y, C.cream)
}

// A Dhaka cycle rickshaw with its painted hood, facing right.
function rickshaw() {
  const p = new Pix(34, 22)
  // folded hood: a painted quarter-dome behind the passenger
  for (let y = 0; y <= 10; y++) for (let x = 0; x <= 10; x++) {
    const d = Math.hypot(x - 10, y - 10)
    if (d <= 9.6 && d >= 5.6 && x <= 10) p.set(x + 1, y + 1, d > 8.4 ? C.yellow : d > 7 ? C.pink : C.cyan)
  }
  // passenger
  p.rect(8, 6, 3, 3, '#e0a070'); p.rect(8, 5, 3, 1, C.ink); p.rect(7, 9, 5, 4, C.violet)
  // seat box with rickshaw-art trim
  p.rect(2, 12, 15, 4, C.pink); p.rect(2, 12, 15, 1, C.yellow)
  for (let x = 3; x < 16; x += 3) p.set(x, 14, C.cyan)
  // driver
  p.rect(21, 3, 3, 3, '#c98a5c'); p.rect(21, 2, 3, 1, C.ink)
  p.rect(20, 6, 4, 5, C.orange); p.line(23, 7, 27, 10, C.orange)
  p.line(20, 11, 23, 14, '#4b6bd6'); p.line(23, 14, 22, 17, '#4b6bd6')
  // frame and handlebar
  p.line(15, 16, 22, 17, C.cyan); p.line(20, 11, 22, 17, C.cyan); p.line(22, 17, 28, 11, C.cyan)
  p.line(28, 11, 28, 17, C.cyan); p.rect(27, 10, 3, 1, C.cream)
  wheel(p, 8, 17, 4)
  wheel(p, 28, 17, 4)
  return p
}

// A courier on a motorbike with a parcel box, facing right (mirrored when drawn).
function courier() {
  const p = new Pix(28, 19)
  p.rect(1, 4, 9, 8, '#c98d4b'); p.rect(1, 4, 9, 1, '#e8b574'); p.rect(5, 4, 1, 8, C.cream)
  p.rect(14, 1, 5, 4, C.cyan); p.rect(17, 3, 3, 2, C.ink)
  p.rect(13, 5, 5, 6, C.pink); p.line(17, 6, 21, 9, C.pink)
  p.line(14, 11, 18, 12, '#4b6bd6'); p.line(18, 12, 18, 15, '#4b6bd6')
  p.rect(4, 12, 17, 2, C.orange); p.line(20, 12, 22, 8, C.orange); p.line(22, 8, 23, 14, C.orange)
  p.rect(23, 9, 2, 2, C.yellow)
  wheel(p, 6, 15, 3)
  wheel(p, 22, 15, 3)
  return p
}

// ---------------------------------------------------------------- banner
function banner() {
  const W = 300, H = 100
  const sky = new Pix(W, H)
  gradient(sky, [[0, C.night], [20, C.navy], [37, C.plum], [50, C.dusk], [60, C.berry], [68, C.rose], [74, C.peach]])

  const stars = [new Pix(W, H), new Pix(W, H), new Pix(W, H)]
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(random() * W), y = Math.floor(random() * 50)
    stars[i % 3].set(x, y, [C.cream, C.lilac, C.cyan, C.cream][Math.floor(random() * 4)])
  }
  ;[[8, 8], [128, 6], [214, 12], [292, 48], [104, 52]].forEach(([x, y], i) => sparkle(stars[i % 3], x, y, i % 2 ? C.cyan : C.pink))

  const planet = new Pix(W, H)
  ringedPlanet(planet, 253, 30, 19, 36, 11)

  // small moon
  const moon = new Pix(W, H)
  moon.disc(217, 57, 4, (x, y) => (x + y > 1 ? '#2aa7b8' : C.cyan))
  moon.set(216, 55, C.cream); moon.set(218, 58, '#2aa7b8')

  // name
  const title = new Pix(W, H)
  title.text('SAJIR HAMID', 14, 16, C.pink, 3)
  title.text('SAJIR HAMID', 12, 14, C.cream, 3)
  title.text('> FULL-STACK DEVELOPER', 13, 42, C.cyan)
  const cursor = new Pix(W, H)
  cursor.rect(13 + textWidth('> FULL-STACK DEVELOPER') + 2, 42, 4, 7, C.yellow)

  // distant city
  const far = new Pix(W, H)
  for (let x = 0; x < W;) {
    const w = 7 + Math.floor(random() * 9)
    const nearParliament = x > 92 && x < 200
    const h = nearParliament ? 5 + Math.floor(random() * 4) : 8 + Math.floor(random() * 13)
    far.rect(x, 78 - h, w, h, '#4a1c62')
    if (random() > 0.6) far.rect(x + 2, 78 - h - 3, 1, 3, '#4a1c62')
    for (let j = 78 - h + 2; j < 76; j += 3) for (let i = x + 1; i < x + w - 1; i += 3) if (random() > 0.78) far.set(i, j, C.peach)
    x += w + 1
  }

  // Jatiya Sangsad Bhaban, the national parliament
  const house = new Pix(W, H)
  const wall = '#241646', lit = '#3b2766', marble = '#6a519e'
  const block = (x, y, w, h) => {
    house.rect(x, y, w, h, wall)
    house.rect(x, y, Math.ceil(w / 3), h, lit)
    for (let j = y + 4; j < 78; j += 5) house.rect(x, j, w, 1, marble)
    house.rect(x, y, w, 1, '#a98fd8')
  }
  block(108, 66, 15, 12); block(177, 66, 15, 12) // outer wings
  block(121, 59, 18, 19); block(161, 59, 18, 19) // towers
  block(137, 54, 26, 24) // assembly hall
  block(143, 51, 14, 4)
  house.disc(150, 66, 7, (x, y) => (y > 2 ? C.orange : C.yellow)) // the great circle
  for (let j = 0; j < 10; j++) { // triangular openings
    house.rect(130 - Math.floor(j / 2), 63 + j, 1 + 2 * Math.floor(j / 2), 1, C.orange)
    house.rect(170 - Math.floor(j / 2), 63 + j, 1 + 2 * Math.floor(j / 2), 1, C.orange)
  }
  for (const x of [112, 117, 181, 186]) house.rect(x, 69, 2, 7, C.yellow)

  // front city
  const city = new Pix(W, H)
  for (let x = 0; x < W;) {
    const w = 9 + Math.floor(random() * 10)
    if (x + w > 96 && x < 204) { x = 204; continue }
    const h = 6 + Math.floor(random() * 13)
    city.rect(x, 78 - h, w, h, '#170e34')
    city.rect(x, 78 - h, w, 1, '#3a2766')
    for (let j = 78 - h + 3; j < 76; j += 4) for (let i = x + 2; i < x + w - 2; i += 3) {
      if (random() > 0.5) city.rect(i, j, 1, 2, random() > 0.25 ? C.yellow : C.cyan)
    }
    x += w + 1
  }
  const palm = ['..gg...gg..', '.gggg.gggg.', 'gg..ggg..gg', 'g..ggtgg..g', '...g.t.g...', '.....t.....', '......t....', '......t....', '......t....', '......t....']
  for (const x of [95, 197]) city.sprite(palm, { g: '#150c30', t: '#150c30' }, x, 68)

  // lake with the reflection, then the road
  const ground = new Pix(W, H)
  ground.rect(0, 78, W, 9, '#1d1247')
  for (let dy = 0; dy < 8; dy++) for (let x = 0; x < W; x++) {
    const src = house.get(x + (dy % 3 === 2 ? 1 : 0), 77 - dy * 2) || city.get(x, 77 - dy * 2)
    if (src && (x + dy * 3) % 7 > 1) ground.set(x, 79 + dy, src === C.yellow || src === C.orange ? '#b4608c' : '#2d1c5c')
  }
  const glints = new Pix(W, H)
  for (let i = 0; i < 15; i++) glints.rect(Math.floor(random() * W), 79 + Math.floor(random() * 7), 3, 1, i % 2 ? C.peach : C.cyan)
  ground.rect(0, 87, W, 13, '#120c26')
  ground.rect(0, 87, W, 1, '#6a519e')
  for (let x = 4; x < W; x += 18) ground.rect(x, 94, 8, 1, '#6a519e')

  const comet = new Pix(W, H)
  for (let i = 0; i < 16; i++) comet.set(196 + i, 8 - Math.floor(i / 2), i < 2 ? C.cream : i < 7 ? C.cyan : C.violet)

  write('banner.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="Sajir Hamid, full-stack developer. Pixel art of Dhaka at night under a ringed planet.">
<style>
.t1{animation:tw 2.6s steps(1) infinite}.t2{animation:tw 3.4s steps(1) -1.1s infinite}.t3{animation:tw 4.1s steps(1) -2.3s infinite}
@keyframes tw{0%,70%{opacity:1}71%,100%{opacity:.2}}
.float{animation:float 6s steps(3) infinite alternate}@keyframes float{to{transform:translateY(3px)}}
.cursor{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
.comet{opacity:0;animation:comet 7s linear -6.4s infinite}
@keyframes comet{0%{opacity:0;transform:translate(0,0)}4%{opacity:1}18%{opacity:0;transform:translate(-70px,35px)}100%{opacity:0}}
.rick{transform:translateX(46px);animation:rick 24s linear -8s infinite}@keyframes rick{from{transform:translateX(-36px)}to{transform:translateX(304px)}}
.bike{transform:translateX(214px);animation:bike 10s linear -.8s infinite}@keyframes bike{from{transform:translateX(304px)}to{transform:translateX(-34px)}}
.glint{animation:tw 1.8s steps(1) infinite}
${STILL}
</style>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="4"/></clipPath>
<g clip-path="url(#frame)">
${sky.svg()}
<g class="t1">${stars[0].svg()}</g><g class="t2">${stars[1].svg()}</g><g class="t3">${stars[2].svg()}</g>
<g class="comet">${comet.svg()}</g>
<g class="float">${planet.svg()}</g>
${moon.svg()}
${title.svg()}<g class="cursor">${cursor.svg()}</g>
${far.svg()}${house.svg()}${city.svg()}${ground.svg()}<g class="glint">${glints.svg()}</g>
<g class="bike"><g transform="translate(0 73)">${courier().flipped().svg()}</g></g>
<g class="rick"><g transform="translate(0 77)">${rickshaw().svg()}</g></g>
</g>
</svg>`)
}

// ---------------------------------------------------------------- link buttons
function button(file, label, icon, accent) {
  const W = 6 + 9 + 4 + textWidth(label) + 7, H = 17
  const p = new Pix(W, H)
  p.rect(1, 0, W - 2, H - 2, accent); p.rect(0, 1, W, H - 4, accent)
  p.rect(2, 1, W - 4, H - 4, C.night); p.rect(1, 2, W - 2, H - 6, C.night)
  p.rect(1, H - 2, W - 2, 2, '#4b2a7a') // pixel drop shadow
  p.sprite(icon, { x: accent }, 6, 4)
  p.text(label, 19, 4, C.cream)
  write(file, `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 3}" height="${H * 3}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="${label}">${p.svg()}</svg>`)
}
const ICONS = {
  mail: ['xxxxxxxxx', 'xx.....xx', 'x.x...x.x', 'x..x.x..x', 'x...x...x', 'x.......x', 'xxxxxxxxx'],
  linkedin: ['xx.......', 'xx.......', '.........', 'xx.xxxxx.', 'xx.xx..xx', 'xx.xx..xx', 'xx.xx..xx'],
  resume: ['.xxxxx...', '.x...xx..', '.x.xx.xx.', '.x.....x.', '.x.xxx.x.', '.x.....x.', '.xxxxxxx.'],
  globe: ['..xxxxx..', '.x..x..x.', 'x..x.x..x', 'xxxxxxxxx', 'x..x.x..x', '.x..x..x.', '..xxxxx..'],
}

// ---------------------------------------------------------------- intro planet
function introPlanet() {
  const W = 72, H = 64
  const planet = new Pix(W, H)
  ringedPlanet(planet, 36, 32, 15, 31, 9)
  const stars = [new Pix(W, H), new Pix(W, H)]
  ;[[8, 10], [60, 8], [66, 50], [12, 52]].forEach(([x, y], i) => sparkle(stars[i % 2], x, y, i % 2 ? C.violet : C.pink))
  const moon = new Pix(7, 7)
  moon.disc(3, 3, 3, (x, y) => (x + y > 0 ? '#1f8fa3' : C.cyan))
  write('planet.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="256" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="Pixel art ringed planet">
<style>.float{animation:float 4s steps(4) infinite alternate}@keyframes float{from{transform:translateY(-2px)}to{transform:translateY(2px)}}
.t1{animation:tw 2.4s steps(1) infinite}.t2{animation:tw 3.1s steps(1) -1.4s infinite}@keyframes tw{0%,65%{opacity:1}66%,100%{opacity:.25}}${STILL}</style>
<g class="t1">${stars[0].svg()}</g><g class="t2">${stars[1].svg()}</g>
<g class="float">${planet.svg()}<g transform="translate(53 8)">${moon.svg()}</g></g>
</svg>`)
}

// ---------------------------------------------------------------- divider
function divider() {
  const W = 300, H = 3
  const p = new Pix(W, H)
  const colours = [C.violet, C.pink, C.orange, C.yellow, C.cyan, C.violet, C.pink, C.orange]
  const seg = W / (colours.length - 1)
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const i = Math.min(colours.length - 2, Math.floor(x / seg))
    const t = (x - i * seg) / seg
    const dither = ((x * 7 + y * 13) % 10) / 10
    p.set(x, y, t > dither ? colours[i + 1] : colours[i])
  }
  write('divider.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="12" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">${p.svg()}</svg>`)
}

// ---------------------------------------------------------------- project covers
// One wide scene per project: title on the left, artwork on the right.
const CW = 300, CH = 76

function cover(file, { title, tagline, accent, ink = accent, sky, label, paint }) {
  const base = new Pix(CW, CH)
  gradient(base, sky)
  for (let i = 0; i < 34; i++) base.set(Math.floor(random() * CW), Math.floor(random() * 40), i % 3 ? '#8e7fc4' : C.cream)
  const layers = paint(base) // returns extra SVG drawn above the background

  const words = new Pix(CW, CH)
  words.text(title, 18, 20, accent, 3)
  words.text(title, 16, 18, C.cream, 3)
  words.text(tagline, 17, 47, ink)

  const frame = new Pix(CW, CH)
  frame.rect(2, 0, CW - 4, 1, accent); frame.rect(2, CH - 1, CW - 4, 1, accent)
  frame.rect(0, 2, 1, CH - 4, accent); frame.rect(CW - 1, 2, 1, CH - 4, accent)
  for (const [x, y] of [[1, 1], [CW - 2, 1], [1, CH - 2], [CW - 2, CH - 2]]) frame.set(x, y, accent)

  write(file, `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${CH * 4}" viewBox="0 0 ${CW} ${CH}" shape-rendering="crispEdges" role="img" aria-label="${label}">
<style>.bob{animation:bob 1.4s steps(2) infinite alternate}@keyframes bob{to{transform:translateY(2px)}}
.road{animation:road .9s linear infinite}@keyframes road{to{transform:translateX(-20px)}}
.tw{animation:tw 2.2s steps(1) infinite}.tw2{animation:tw 2.9s steps(1) -1.2s infinite}@keyframes tw{0%,60%{opacity:1}61%,100%{opacity:.25}}
.fall{animation:fall 1.2s linear infinite}@keyframes fall{from{transform:translateY(-12px)}to{transform:translateY(0)}}
${STILL}</style>
<clipPath id="c"><path d="M2 0H${CW - 2}V1H${CW - 1}V2H${CW}V${CH - 2}H${CW - 1}V${CH - 1}H${CW - 2}V${CH}H2V${CH - 1}H1V${CH - 2}H0V2H1V1H2Z"/></clipPath>
<g clip-path="url(#c)">${base.svg()}${layers}${words.svg()}${frame.svg()}</g>
</svg>`)
}

const layer = () => new Pix(CW, CH)

// Steadfast: a courier van on the road
function paintCourier(base) {
  const van = layer(), road = new Pix(CW + 20, CH)
  for (let x = 0; x < CW;) {
    const w = 7 + Math.floor(random() * 10), h = 3 + Math.floor(random() * 8)
    base.rect(x, 64 - h, w, h, '#3c1858'); x += w + 1
  }
  base.rect(0, 64, CW, 12, '#150d2c'); base.rect(0, 64, CW, 1, '#7d5cb8')
  for (let x = 0; x < CW + 20; x += 20) road.rect(x, 70, 10, 1, '#7d5cb8')
  base.disc(280, 17, 7, C.cyan); for (let i = 0; i < 7; i++) base.rect(280 - (6 - i), 22 + i, 2 * (6 - i) + 1, 1, C.cyan)
  base.disc(280, 17, 4, C.night); base.line(278, 17, 279, 19, C.yellow); base.line(279, 19, 283, 15, C.yellow)
  van.rect(224, 36, 34, 22, C.orange); van.rect(224, 36, 34, 2, C.yellow); van.rect(224, 52, 34, 2, C.pink)
  van.rect(258, 43, 14, 15, C.orange); van.rect(258, 43, 14, 2, C.yellow)
  van.rect(261, 46, 8, 6, C.cyan); van.rect(261, 46, 3, 2, C.cream); van.rect(271, 54, 2, 2, C.cream)
  van.rect(234, 41, 12, 9, '#c98d4b'); van.rect(234, 41, 12, 1, '#e8b574'); van.rect(239, 41, 2, 9, C.cream)
  van.rect(223, 58, 50, 1, C.ink)
  wheel(van, 234, 60, 5); wheel(van, 263, 60, 5)
  for (const [x, y, w] of [[206, 40, 13], [200, 46, 19], [209, 52, 10]]) van.rect(x, y, w, 1, C.cream)
  van.rect(212, 24, 9, 8, '#c98d4b'); van.rect(212, 24, 9, 1, '#e8b574'); van.rect(216, 24, 1, 8, C.cream)
  return `<g class="road">${road.svg()}</g><g class="bob">${van.svg()}</g>`
}

// BDBac Atlas: a petri dish full of colonies, and a magnifying glass
function paintDish(base) {
  const cx = 255, cy = 38
  base.disc(cx, cy, 31, '#7fd8cc'); base.disc(cx, cy, 29, '#d9fff8'); base.disc(cx, cy, 27, '#10363f'); base.disc(cx, cy, 23, '#14434b')
  const colonies = [layer(), layer()]
  const clusters = [[-9, -9, C.cyan], [8, -10, '#5b8dff'], [11, 6, C.pink], [-10, 7, C.yellow], [1, 1, '#7ee081'], [0, 15, C.orange]]
  clusters.forEach(([dx, dy, colour], n) => {
    for (let i = 0; i < 16; i++) {
      const a = random() * Math.PI * 2, r = random() * 8
      const x = Math.round(cx + dx + r * Math.cos(a)), y = Math.round(cy + dy + r * Math.sin(a))
      if (Math.hypot(x - cx, y - cy) > 23) continue
      const target = i < 11 ? base : colonies[n % 2]
      if (i % 4 === 0) target.disc(x, y, 2, colour); else target.rect(x, y, 2, 2, colour)
    }
  })
  const glass = layer()
  glass.disc(218, 50, 8, C.cream); glass.disc(218, 50, 6, '#1f5560'); glass.rect(215, 47, 3, 2, C.cyan); glass.set(220, 52, C.yellow)
  for (let i = 0; i < 9; i++) glass.rect(223 + i, 56 + i, 3, 3, C.orange)
  return `<g class="tw">${colonies[0].svg()}</g><g class="tw2">${colonies[1].svg()}</g><g class="bob">${glass.svg()}</g>`
}

// Earth Pulse: a globe with a plane circling it
function paintGlobe(base) {
  const cx = 253, cy = 38, r = 25
  const orbit = (target, front) => {
    for (let a = 0; a < 360; a += 7) {
      const y = 11 * Math.sin(a * Math.PI / 180)
      if ((y >= 0) === front) target.set(cx + 39 * Math.cos(a * Math.PI / 180), cy + y, C.cyan)
    }
  }
  orbit(base, false)
  const land = [[-12, -10, 8], [-6, -4, 7], [-9, 5, 5], [-5, 12, 4], [9, -13, 6], [13, -5, 8], [10, 4, 5], [18, 12, 4]]
  base.disc(cx, cy, r + 2, '#4a63c8')
  base.disc(cx, cy, r, (x, y) => {
    const green = land.some(([lx, ly, lr]) => Math.hypot(x - lx, y - ly) < lr - ((x * 3 + y * 5) % 3 === 0 ? 1.5 : 0))
    const dark = x * 0.7 + y * 0.7 > r * 0.45
    return green ? (dark ? '#1f8f6a' : '#43d69a') : dark ? '#1c4a9e' : '#2f7ae0'
  })
  const front = layer()
  orbit(front, true)
  const ping = layer()
  ping.circle(245, 33, 4, C.yellow); ping.rect(245, 33, 1, 1, C.cream)
  const plane = new Pix(9, 9)
  plane.sprite(['....x....', '...xxx...', '...xxx...', '.xxxxxxx.', 'xxxxxxxxx', '...xxx...', '...xxx...', '..xxxxx..', '.........'], { x: C.cream }, 0, 0)
  return `${front.svg()}<g class="tw">${ping.svg()}</g>
<g><g transform="rotate(90) translate(-4 -4)">${plane.svg()}</g><animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path="M292 38A39 11 0 1 1 214 38A39 11 0 1 1 292 38Z"/></g>`
}

// BookSwap: stacked books and one floating between two swap arrows
function paintBooks(base) {
  base.rect(0, 66, CW, 10, '#2a1650'); base.rect(0, 66, CW, 1, '#7d5cb8')
  const book = (x, y, w, h, colour, trim) => {
    base.rect(x, y, w, h, colour); base.rect(x + w - 4, y + 1, 3, h - 2, C.cream)
    base.rect(x + 3, y, 2, h, trim); base.rect(x + 7, y, 1, h, trim); base.rect(x, y + h - 1, w, 1, C.ink)
  }
  book(212, 58, 42, 8, C.pink, C.yellow)
  book(216, 51, 36, 7, C.cyan, C.night)
  book(210, 44, 40, 7, C.orange, C.cream)
  book(219, 37, 30, 7, C.violet, C.cyan)
  for (const [x, y, c, t] of [[262, 40, C.yellow, C.pink], [271, 35, C.cyan, C.violet], [280, 44, C.pink, C.cream]]) {
    base.rect(x, y, 8, 66 - y, c); base.rect(x, y + 4, 8, 2, t); base.rect(x, 60, 8, 2, t); base.rect(x + 7, y, 1, 66 - y, C.ink)
  }
  const hover = layer()
  for (let i = 0; i < 13; i++) {
    const lift = Math.round(Math.sin(i / 12 * Math.PI) * 3)
    hover.rect(245 - i, 15 - lift, 1, 9, C.cream); hover.rect(246 + i, 15 - lift, 1, 9, C.cream)
    hover.set(245 - i, 24 - lift, C.pink); hover.set(246 + i, 24 - lift, C.pink)
    if (i > 2 && i < 11) for (const row of [17, 20]) { hover.set(245 - i, row - lift, C.lilac); hover.set(246 + i, row - lift, C.lilac) }
  }
  hover.rect(245, 14, 2, 11, C.violet)
  const arrow = ['....x..', '....xx.', 'xxxxxxx', '....xx.', '....x..']
  hover.sprite(arrow, { x: C.cyan }, 267, 12)
  hover.sprite(arrow.map((row) => [...row].reverse().join('')), { x: C.yellow }, 218, 20)
  return `<g class="bob">${hover.svg()}</g>`
}

// drive-dl: files raining from the cloud into a folder, several at once
function paintDownload(base) {
  const files = layer()
  for (const [x, start, colour] of [[238, 25, C.cyan], [251, 29, C.pink], [264, 23, C.yellow]]) {
    for (let y = start; y < 60; y += 12) {
      files.rect(x, y, 6, 7, C.cream); files.rect(x + 4, y, 2, 2, colour); files.rect(x + 1, y + 3, 4, 1, colour); files.rect(x + 1, y + 5, 3, 1, colour)
    }
  }
  const front = layer()
  for (const [x, y, r] of [[240, 17, 8], [253, 13, 11], [267, 17, 8]]) front.disc(x, y, r, C.lilac)
  front.rect(233, 17, 42, 9, C.lilac)
  for (const [x, y, r] of [[241, 16, 6], [253, 12, 8], [265, 16, 6]]) front.disc(x, y, r, C.cream)
  front.rect(236, 18, 36, 6, C.cream)
  front.rect(228, 50, 17, 5, '#d99a45'); front.rect(228, 54, 52, 17, '#d99a45'); front.rect(231, 58, 52, 13, C.yellow); front.rect(231, 58, 52, 2, '#ffe29a')
  front.rect(251, 63, 12, 2, C.night); front.rect(255, 61, 4, 6, C.night)
  base.rect(0, 71, CW, 5, '#150d2c')
  return `<g class="fall">${files.svg()}</g>${front.svg()}`
}

// DevPulse: an issue board, with a bug on the loose
function paintBoard(base) {
  base.rect(0, 68, CW, 8, '#150d2c'); base.rect(0, 68, CW, 1, '#7d5cb8')
  base.rect(205, 9, 85, 56, '#7d5cb8'); base.rect(206, 10, 83, 54, '#120c2c')
  base.rect(206, 10, 83, 7, '#2d1c5c')
  ;[C.pink, C.yellow, '#43d69a'].forEach((c, i) => base.rect(209 + i * 5, 12, 3, 3, c))

  const card = (target, x, y, colour) => {
    target.rect(x, y, 23, 10, '#33206a'); target.rect(x, y, 2, 10, colour)
    target.rect(x + 5, y + 3, 14, 1, C.cream); target.rect(x + 5, y + 6, 9, 1, C.lilac)
  }
  // three columns: open, in progress, resolved
  const columns = [[209, C.pink, 3], [236, C.yellow, 2], [263, '#43d69a', 2]]
  for (const [x, colour, count] of columns) {
    base.rect(x, 20, 23, 2, colour)
    for (let i = 0; i < count; i++) card(base, x, 25 + i * 12, colour)
  }
  const done = layer()
  card(done, 263, 49, '#43d69a')
  done.line(277, 54, 279, 56, '#43d69a'); done.line(279, 56, 283, 51, '#43d69a')

  const bug = layer()
  bug.sprite([
    '..x.......x..',
    '...x.....x...',
    '....hhhhh....',
    'x...hehehh..x',
    '.x.rrrkrrr.x.',
    '..rrrrkrrrr..',
    'xxrkkrkrkkrxx',
    '..rkkrkrkkr..',
    '.xrrrrkrrrrx.',
    'x..rrrkrrr..x',
    '....rrkrr....',
  ], { x: C.lilac, h: '#a8328c', e: C.cream, r: C.pink, k: C.ink }, 184, 51)
  return `<g class="tw">${done.svg()}</g><g class="bob">${bug.svg()}</g>`
}

function covers() {
  cover('cover-steadfast.svg', {
    title: 'STEADFAST', tagline: 'FROM CHAT TO DOORSTEP', accent: C.orange, ink: C.yellow, paint: paintCourier,
    sky: [[0, C.night], [18, C.navy], [32, C.plum], [44, C.dusk], [54, C.berry]], label: 'Steadfast Courier System',
  })
  cover('cover-bdbac.svg', {
    title: 'BDBAC ATLAS', tagline: 'BACTERIA OF BANGLADESH', accent: '#43d69a', paint: paintDish,
    sky: [[0, C.night], [26, '#0f1b36'], [46, '#10303f'], [62, '#12454a']], label: 'BDBac Atlas',
  })
  cover('cover-earthpulse.svg', {
    title: 'EARTH PULSE', tagline: 'LIVE FLIGHTS ON A GLOBE', accent: C.cyan, paint: paintGlobe,
    sky: [[0, C.ink], [30, C.night], [52, C.navy], [66, '#1d2a63']], label: 'Earth Pulse',
  })
  cover('cover-bookswap.svg', {
    title: 'BOOKSWAP', tagline: 'SELL OR SWAP TEXTBOOKS', accent: C.pink, ink: '#ffc2da', paint: paintBooks,
    sky: [[0, C.night], [20, C.navy], [36, C.plum], [52, C.dusk]], label: 'BookSwap',
  })
  cover('cover-drivedl.svg', {
    title: 'DRIVE-DL', tagline: 'FAST FOLDER DOWNLOADS', accent: C.yellow, paint: paintDownload,
    sky: [[0, C.night], [24, C.navy], [44, C.plum], [60, '#4a2260']], label: 'drive-dl',
  })
  cover('cover-devpulse.svg', {
    title: 'DEVPULSE', tagline: 'TRACK BUGS AND FEATURES', accent: C.violet, ink: '#cdb8ff', paint: paintBoard,
    sky: [[0, C.night], [22, C.navy], [40, '#241456'], [56, '#2f1a68']], label: 'DevPulse',
  })
}

// ---------------------------------------------------------------- toolbox
// rough rendered width of a pill label at font-size 25
const pillText = s => [...s].reduce((n, ch) =>
  n + (/[MWmw]/.test(ch) ? 21 : /[A-Z]/.test(ch) ? 16 : /[ijlt.\/ I]/.test(ch) ? 7 : 13), 0)

function toolbox() {
  const rows = [
    ['LANGUAGE', C.cream, ['TypeScript', 'JavaScript', 'Python', 'Java', 'C']],
    ['FRONTEND', C.pink, ['React', 'Next.js', 'Vite', 'TanStack Query', 'Zod', 'Recharts']],
    ['STYLING', C.yellow, ['Tailwind', 'shadcn/ui', 'daisyUI', 'HTML/CSS']],
    ['BACKEND', C.orange, ['Node.js', 'Express', 'FastAPI', 'Django', 'Flask', 'WebSockets', 'REST APIs']],
    ['DATA', C.cyan, ['MySQL', 'PostgreSQL', 'MongoDB', 'Prisma', 'Firebase']],
    ['DEVOPS', C.lilac, ['Docker', 'GitHub Actions', 'Vercel', 'Render', 'Netlify', 'Linux']],
    ['AI', C.rose, ['LLM APIs', 'RAG', 'AI coding agents']],
    ['TOOLS', C.violet, ['Git', 'Vitest', 'Jest', 'Postman', 'Figma', 'Apps Script']],
  ]
  const W = 800, X0 = 190, XMAX = W - 24, lineH = 56, gapH = 14
  let body = '', y = 18
  rows.forEach(([group, colour, items]) => {
    const label = new Pix(textWidth(group), 7)
    label.text(group, 0, 0, colour)
    body += `<g transform="translate(28 ${y + 12}) scale(3)" shape-rendering="crispEdges">${label.svg()}</g>`
    let x = X0
    for (const item of items) {
      const w = Math.max(60, Math.round(pillText(item)) + 36)
      if (x > X0 && x + w > XMAX) { x = X0; y += lineH }
      body += `<path fill="${colour}" shape-rendering="crispEdges" d="M${x + 4} ${y}h${w - 8}v4h4v37h-4v4h-${w - 8}v-4h-4v-37h4z"/><path fill="#1c1240" shape-rendering="crispEdges" d="M${x + 4} ${y + 4}h${w - 8}v37h-${w - 8}z"/><text x="${x + w / 2}" y="${y + 31}" text-anchor="middle" font-size="25" fill="${C.cream}">${item}</text>`
      x += w + 10
    }
    y += lineH + gapH
  })
  const H = y + 6
  write('toolbox.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}" role="img" aria-label="${rows.map(([g, , i]) => `${g.toLowerCase()}: ${i.join(', ')}`).join('. ')}"><rect width="${W}" height="${H}" rx="14" fill="${C.night}"/>${body}</svg>`)
}

banner()
button('btn-email.svg', 'EMAIL', ICONS.mail, C.pink)
button('btn-linkedin.svg', 'LINKEDIN', ICONS.linkedin, C.cyan)
button('btn-resume.svg', 'RESUME', ICONS.resume, C.yellow)
button('btn-portfolio.svg', 'PORTFOLIO', ICONS.globe, C.violet)
introPlanet()
divider()
covers()
toolbox()
