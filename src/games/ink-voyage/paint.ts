import { atSea, bank, clamp, elevation, glyphX, span, type Journey } from './engine'
import { artwork, background, type Scroll, type Stop } from './scrolls'
import { drawTraveller } from './traveller'

type Context = CanvasRenderingContext2D
type Sheet = 'grove' | 'crags' | 'sights'
// Ignore the translucent paper surrounding each ink silhouette. Do the alpha test once at load.
function sprites(image: HTMLImageElement, paper: boolean, scroll: Scroll) {
  const sheet = document.createElement('canvas')
  sheet.width = image.naturalWidth
  sheet.height = image.naturalHeight
  const ctx = sheet.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height)
  const rgba = pixels.data
  const wash = scroll.id === 'qing' ? 0.85 : scroll.id === 'yuan' ? 0.75 : 0
  for (let i = 0; i < rgba.length; i += 4) {
    const density = clamp((rgba[i + 3] - 195) / 44, 0, 1)
    const light = (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3
    rgba[i + 3] = 255 * density * (paper ? clamp((217 - light) / 36, 0, 1) : 1)
    if (wash && rgba[i + 3]) {
      // Carry the cool ink or ochre wash into the foliage, leaving the lanterns vermilion.
      const amount = paper ? wash : wash * 0.45
      const warmth = scroll.id === 'yuan' ? 0.2 : 0.035
      rgba[i] += amount * (light * (1 + warmth) - rgba[i])
      rgba[i + 1] += amount * (light - rgba[i + 1])
      rgba[i + 2] += amount * (light * (1 - warmth) - rgba[i + 2])
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return sheet
}

export async function loadArt(scroll: Scroll) {
  const image = async (src: string) => {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  }
  const [sky, grove, crags, sights] = await Promise.all(
    [background(scroll), artwork('grove'), artwork('crags'), artwork('sights')].map(image),
  )
  return {
    sky,
    grove: sprites(grove, true, scroll),
    crags: sprites(crags, true, scroll),
    sights: sprites(sights, false, scroll),
  }
}
type Art = Awaited<ReturnType<typeof loadArt>>

// Tight source bounds within the three 3×2 sheets. Anchor all cutouts at their base.
const bounds: Record<Sheet, number[][]> = {
  grove: [
    [5, 0, 498, 487],
    [504, 23, 506, 459],
    [1062, 10, 466, 475],
    [0, 553, 506, 401],
    [508, 512, 492, 493],
    [1044, 506, 468, 496],
  ],
  crags: [
    [18, 5, 452, 483],
    [506, 115, 508, 354],
    [1022, 22, 510, 457],
    [6, 521, 451, 458],
    [502, 586, 502, 389],
    [1032, 531, 494, 449],
  ],
  sights: [
    [31, 77, 471, 411],
    [576, 8, 394, 483],
    [1038, 145, 482, 340],
    [10, 543, 502, 397],
    [523, 552, 483, 388],
    [1110, 529, 310, 463],
  ],
}
function stamp(
  c: Context,
  art: Art,
  sheet: Sheet,
  index: number,
  x: number,
  y: number,
  height: number,
  flip = false,
) {
  const [sx, sy, sw, sh] = bounds[sheet][index]
  const width = (height * sw) / sh
  if (flip) {
    c.save()
    c.translate(x, 0)
    c.scale(-1, 1)
    x = 0
  }
  c.drawImage(art[sheet], sx, sy, sw, sh, x - width / 2, y - height, width, height)
  if (flip) c.restore()
}
const noise = (n: number) => {
  const v = Math.sin(n * 42.819 + 2.73) * 43758.5453
  return v - Math.floor(v)
}
function stroke(
  c: Context,
  dye: string,
  width: number,
  x: number,
  y: number,
  x2: number,
  y2: number,
) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.strokeStyle = dye
  c.lineWidth = width
  c.stroke()
}

function sky(c: Context, art: Art, run: Journey, w: number, h: number, progress: number) {
  const time = run.time
  const width = Math.max(w * 1.57, (h * art.sky.width) / art.sky.height)
  const height = (width * art.sky.height) / art.sky.width
  c.drawImage(art.sky, (w - width) * (0.12 + progress * 0.88), (h - height) * 0.4, width, height)
  const mist = c.createLinearGradient(0, h * 0.45, 0, h * 0.83)
  mist.addColorStop(0, run.scroll.palette.mist + '00')
  mist.addColorStop(1, run.scroll.palette.mist + '88')
  c.fillStyle = mist
  c.fillRect(0, h * 0.45, w, h * 0.39)
  // A flight of wild geese, each wing pivoting about the breast.
  for (let i = 0; i < 7; i++) {
    const x = w * 0.58 + Math.sin(time * 0.12) * w * 0.19 - i * 36
    const y = h * 0.28 + Math.sin(time * 0.5 + i * 0.7) * 12 + Math.abs(i - 2) * 12
    const wing = Math.sin(time * 4 + i) * 9
    c.beginPath()
    c.moveTo(x - 14, y + wing)
    c.quadraticCurveTo(x - 6, y - 3, x, y)
    c.quadraticCurveTo(x + 4, y - 5, x + 12, y + wing)
    c.quadraticCurveTo(x + 4, y - 2, x, y + 2)
    c.fillStyle = '#39332cd9'
    c.fill()
  }
}

// A repeating wash of mineral pigment, rock seams and dots of moss below the path.
export function makeRockTexture(scroll: Scroll, art: Art) {
  const tile = document.createElement('canvas')
  tile.width = 768
  tile.height = 440
  const c = tile.getContext('2d')!
  const { rock, ink, grass, mist } = scroll.palette
  c.fillStyle = rock
  c.fillRect(0, 0, 768, 440)
  for (let i = 0; i < 220; i++) {
    const x = noise(i) * 940 - 90,
      y = noise(i + 800) * 540 - 60
    const width = 12 + noise(i + 30) * 75,
      depth = noise(i + 290) * 150
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + width, y - 15)
    c.lineTo(x + width * 0.52, y + depth)
    c.lineTo(x - width * 0.5, y + depth * 0.72)
    c.closePath()
    c.fillStyle = [ink + '47', mist + '21', grass + '40'][i % 3]
    c.fill()
    for (let j = 0; j < 5; j++) {
      const dx = x + j * 2
      stroke(c, ink + '66', noise(i + j) * 1.7, dx, y + 3, dx - width * 0.47, y + depth * 0.7)
    }
  }
  c.globalAlpha = 0.65
  for (let i = 0; i < 6; i++) {
    for (const offset of [-tile.width, 0, tile.width]) {
      stamp(
        c,
        art,
        'crags',
        scroll.id === 'song' ? 0 : 2,
        offset + i * 128,
        438 + noise(i) * 20,
        490 + noise(i + 1) * 152,
        i % 2 === 0,
      )
    }
  }
  c.globalAlpha = 1
  for (let i = 0; i < 12500; i++) {
    c.fillStyle = [ink + '65', mist + '46', grass + '66'][i % 3]
    c.fillRect(noise(i) * 768, noise(i + 500) * 440, noise(i + 240) * 3, noise(i + 51) * 2)
  }
  return tile
}

function bankPath(
  c: Context,
  run: Journey,
  stop: Stop,
  left: number,
  right: number,
  rock: CanvasPattern,
) {
  if (left >= right) return
  const { ink, earth, mist, grass } = run.scroll.palette
  const top = (x: number) => -elevation(stop.terrain, x)
  c.save()
  c.beginPath()
  c.moveTo(left, 480)
  for (let x = left; x < right; x += 7) c.lineTo(x, top(x) - 6 + Math.sin(x * 0.06) * 2)
  c.lineTo(right, top(right) - 5)
  c.lineTo(right, 480)
  c.closePath()
  c.fillStyle = rock
  c.fill()
  c.clip()
  const shade = c.createLinearGradient(0, 0, 0, 265)
  shade.addColorStop(0, ink + '20')
  shade.addColorStop(1, ink + 'fc')
  c.fillStyle = shade
  c.fillRect(left, -140, right - left, 640)
  c.restore()
  // Broken ochre wash at the trail edge. Use fixed world coordinates so the strokes never shimmer.
  for (const [offset, width, color] of [
    [10, 26, ink],
    [8, 24, grass],
    [5, 19, earth],
    [-1, 10, mist],
  ] as const) {
    c.beginPath()
    c.moveTo(left, top(left) + offset)
    for (let x = Math.ceil(left / 7) * 7; x < right; x += 7)
      c.lineTo(x, top(x) + offset + noise(x) * 2)
    c.lineTo(right, top(right) + offset)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (let x = Math.ceil(left / 6) * 6; x < right; x += 6) {
    const y = top(x) + noise(x) * 18 - 2
    stroke(c, ink + '77', noise(x + 1) * 2.8, x, y, x + noise(x + 2) * 18, y + noise(x + 3) * 3)
    if (noise(x + 20) > 0.8) {
      for (let j = -2; j <= 2; j++)
        stroke(c, grass, 1.1, x, y + 2, x + 3 * j, y - 8 - noise(x + j) * 9)
    }
  }
}

function river(
  c: Context,
  art: Art,
  run: Journey,
  stop: Stop,
  leg: number,
  left: number,
  right: number,
) {
  const { ink, water, mist } = run.scroll.palette
  const bridge = stop.terrain === 'bridge'
  const y = bridge ? 93 : 43
  const grad = c.createLinearGradient(0, y - 45, 0, 270)
  grad.addColorStop(0, water + '00')
  grad.addColorStop(0.25, water + 'ac')
  grad.addColorStop(1, ink)
  c.fillStyle = grad
  c.fillRect(bank - 8, y - 45, span - 2 * bank + 16, 470)
  for (let i = 0; i < 260; i++) {
    const x = bank + noise(i) * (span - 2 * bank - 60) + Math.sin(i + run.time) * 11
    if (x < left - 80 || x > right) continue
    const py = y + noise(i + 65) * 297
    stroke(
      c,
      i % 3 ? mist + '94' : ink + '7a',
      1 + noise(i) * 2,
      x,
      py,
      x + 18 + noise(i + 33) * 42,
      py,
    )
  }
  if (!bridge) {
    const x = clamp(run.leg === leg ? run.x : run.leg > leg ? span : 0, bank, span - bank)
    stamp(c, art, 'sights', 4, x - 58, y + 14 + Math.sin(run.time * 2) * 2, 191)
    return
  }
  const top = (x: number) => -elevation('bridge', x)
  const step = (span - bank * 2) / 28
  for (let i = 0; i < 28; i++) {
    const a = bank + i * step,
      b = a + step
    if (b < left || a > right) continue
    if (i % 2 === 0) {
      stroke(c, ink, 17, a, top(a), a, 112)
      stroke(c, '#914c2b', 11, a, top(a), a, 110)
      stroke(c, ink, 6, a, top(a) + 56, b, top(b) + 5)
      stroke(c, ink, 6, a, top(a) + 56, a - step, top(a - step) + 5)
      for (let j = 0; j < 4; j++) {
        const len = 15 + noise(i + j) * 30
        stroke(
          c,
          j % 2 ? water : mist,
          1.6,
          a - len * 0.65,
          110 + j * 2,
          a + len * 0.65,
          110 + j * 2,
        )
      }
      stroke(c, ink + '55', 11, a, 118, a, 135)
    }
    for (const offset of [-38, -20, 5]) {
      stroke(c, ink, offset === 5 ? 18 : 6, a, top(a) + offset, b + 1, top(b) + offset)
      stroke(
        c,
        offset === 5 ? '#be7741' : '#aa4e28',
        offset === 5 ? 11 : 3,
        a,
        top(a) + offset,
        b + 1,
        top(b) + offset,
      )
    }
    stroke(c, ink, 9, a, top(a) - 48, a, top(a) + 5)
    stroke(c, '#af5429', 6, a, top(a) - 48, a, top(a) + 5)
    stroke(c, '#f9c974', 10, a - 1, top(a) - 48, a + 1, top(a) - 48)
    stroke(c, mist, 3, a, top(a) - 3, b, top(b) - 3)
  }
}

const trees: Record<string, number[]> = {
  song: [0, 3, 2, 0, 1],
  yuan: [4, 5, 2, 4, 0],
  ming: [1, 3, 1, 2, 0],
  qing: [3, 5, 0, 3, 5],
}
function landscape(
  c: Context,
  art: Art,
  run: Journey,
  leg: number,
  left: number,
  right: number,
  rock: CanvasPattern,
) {
  const { scroll } = run
  const stop = scroll.stops[leg]
  const wet = stop.terrain === 'bridge' || stop.terrain === 'ferry'
  const options = trees[scroll.id]
  if (leg === 0 && left < 300) {
    stamp(c, art, 'crags', scroll.id === 'song' ? 0 : 2, -225, 12, 400)
    stamp(c, art, 'grove', options[0], -114, 10, 370)
    stamp(c, art, 'sights', 5, 99, 6, 139)
  }
  for (let i = 0; i < 5; i++) {
    const x = 426 + i * 341 + leg * 18
    if (wet || x < left - 220 || x > right + 220) continue
    const y = -elevation(stop.terrain, x)
    if (i % 2 === 1)
      stamp(c, art, 'grove', options[(i + leg) % 5], x, y + 12, 200 + noise(i + leg) * 130, i === 3)
    else stamp(c, art, 'crags', i === 2 ? 5 : 1, x, y + 21, 95 + noise(x) * 88)
  }
  if (right > span - 410) {
    stamp(c, art, 'grove', options[(leg + 1) % 5], span - 146, 6, 258, leg % 2 === 0)
    stamp(c, art, 'grove', options[(leg + 3) % 5], span + 200, 11, 272)
    const landmark = { pavilion: 0, tower: 1, gate: 2, cottage: 3 }[stop.landmark]
    stamp(c, art, 'sights', landmark, span + 21, 5, [207, 355, 219, 180][landmark])
  }
  if (wet) river(c, art, run, stop, leg, left, right)
  if (!wet) bankPath(c, run, stop, left, right, rock)
  else {
    bankPath(c, run, stop, left, Math.min(right, bank), rock)
    bankPath(c, run, stop, Math.max(left, span - bank), right, rock)
    stamp(c, art, 'crags', 1, bank - 28, 133, 101)
    stamp(c, art, 'crags', 1, span - bank + 25, 147, 135, true)
  }
  for (let i = Math.ceil(left / 168); i * 168 < right; i++) {
    const x = i * 168 + 65 * noise(i) + 40
    if (wet && x > bank - 28 && x < span - bank + 28) continue
    stamp(
      c,
      art,
      'crags',
      noise(i - 1) > 0.37 ? 4 : 3,
      x,
      32 - elevation(stop.terrain, x),
      33 + noise(i) * 37,
      i % 3 === 0,
    )
  }
}

function characters(c: Context, run: Journey) {
  const { line, terrain, lifts } = run.scroll.stops[run.leg]
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i < line.length; i++) {
    const time = run.pickups[run.leg][i]
    const age = run.time - time
    if (time >= 0 && age > 0.62) continue
    const x = glyphX(i, line.length)
    c.save()
    c.translate(x, -elevation(terrain, x) - 61 - lifts[i] + Math.sin(run.time * 2.7 + i) * 4)
    if (time >= 0) {
      c.globalAlpha = 1 - age / 0.62
      for (let j = 0; j < 10; j++) {
        const angle = (j * Math.PI) / 5
        c.fillStyle = '#fff5b0'
        c.fillRect(Math.sin(angle) * age * 120, Math.cos(angle) * age * 120 - age * 55, 5, 4)
      }
      c.translate(0, -age * 144)
    }
    const glow = c.createRadialGradient(0, 0, 6, 0, 0, 55)
    glow.addColorStop(0, '#fff8ae')
    glow.addColorStop(1, '#ffd54900')
    c.fillStyle = glow
    c.fillRect(-55, -55, 110, 110)
    c.beginPath()
    c.arc(0, 0, 28, 0, 2 * Math.PI)
    c.fillStyle = '#fff0c7ed'
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#9f551f'
    c.stroke()
    c.beginPath()
    c.arc(0, 0, 32, 0, 2 * Math.PI)
    c.strokeStyle = '#fff7a9'
    c.stroke()
    c.font = '39px "Voyage Brush","Kaiti SC",serif'
    c.fillStyle = '#673217'
    c.fillText(line[i], 0, 2)
    c.restore()
  }
}

export function paint(
  c: Context,
  run: Journey,
  art: Art,
  rock: CanvasPattern,
  w: number,
  h: number,
) {
  const x = run.leg * span + run.x
  const distance = run.scroll.stops.length * span
  const camera = x - w * 0.28
  const base = h * 0.735
  sky(c, art, run, w, h, x / distance)

  c.save()
  c.translate(-camera, base)
  c.lineJoin = 'round'
  for (let leg = 0; leg < run.scroll.stops.length; leg++) {
    const origin = leg * span
    const left = Math.max(leg ? 0 : -w, camera - origin - 350)
    const right = Math.min(
      leg === run.scroll.stops.length - 1 ? span + w : span,
      camera - origin + w + 350,
    )
    if (left >= right) continue
    c.save()
    c.translate(origin, 0)
    landscape(c, art, run, leg, left, right, rock)
    c.restore()
  }
  c.save()
  c.translate(run.leg * span, 0)
  characters(c, run)
  c.restore()

  const { terrain } = run.scroll.stops[run.leg]
  const afloat = atSea(terrain, run.x)
  c.translate(x, -elevation(terrain, run.x))
  c.fillStyle = '#241d1b53'
  c.beginPath()
  c.ellipse(0, 2, 26 - run.altitude * 0.05, 4, 0, 0, 2 * Math.PI)
  c.fill()
  c.translate(0, -run.altitude)
  drawTraveller(c, run, afloat)
  c.restore()

  // Near reeds and boughs pass the viewer faster than the track.
  const front = x * 1.34
  for (let i = Math.floor(front / 391) - 1; i < (front + w + 220) / 391; i++) {
    const size = 145 + noise(i) * 88
    stamp(c, art, 'crags', i % 3 === 0 ? 3 : 4, i * 391 - front, h + 66, size, i % 2 === 0)
  }
  for (let i = 0; i < 20; i++) {
    const drift = (((noise(i) * w + run.time * 23 + w * 3 - front * 0.2) % w) + w) % w
    const fall = (noise(i + 50) * h + run.time * 18) % h
    c.fillStyle = i % 3 === 1 ? '#fff5cbbf' : run.scroll.palette.grass + 'b6'
    c.beginPath()
    c.ellipse(drift + Math.sin(run.time + i) * 14, fall, 5, 1.8, run.time * 0.8 + i, 0, Math.PI * 2)
    c.fill()
  }
}
