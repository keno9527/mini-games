import {
  ATMOSPHERES,
  scrollAsset,
  type AtmosphereId,
  type LeisureSeal,
  type MasterScroll,
} from './scrolls.ts'

export interface KeepsakeOptions {
  scroll: MasterScroll
  atmosphere: AtmosphereId
  seal: LeisureSeal
  score?: number
  pickedCount?: number
  dodges?: number
  flawless?: boolean
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

/**
 * Synthesizes a high-resolution (1600x960) mounted Xuan-paper Chinese poem-scroll keepsake card
 * featuring the real public-domain masterwork panorama, vertical right-to-left calligraphy,
 * poetic-eye colophon, and player's chosen vermilion leisure seal.
 */
export async function renderKeepsakeCanvas(opts: KeepsakeOptions): Promise<HTMLCanvasElement> {
  const { scroll, atmosphere, seal, score, pickedCount, dodges, flawless } = opts
  const W = 1600
  const H = 960
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const isNight = atmosphere === 'night'

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))])
  }

  const cover = await loadImg(scrollAsset(scroll.cover))

  // 1. Outer silk brocade mounting frame (锦绫装裱)
  const bgGrad = ctx.createLinearGradient(0, 0, W, H)
  if (isNight) {
    bgGrad.addColorStop(0, '#18242e')
    bgGrad.addColorStop(1, '#101922')
  } else {
    bgGrad.addColorStop(0, '#e3d3b1')
    bgGrad.addColorStop(1, '#d1bd95')
  }
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Inner Xuan-paper sheet
  const pad = 42
  ctx.fillStyle = isNight ? '#1b2a36' : '#fbf1db'
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2)

  // Double-ruled traditional silk borders
  ctx.strokeStyle = isNight ? 'rgba(226, 205, 162, 0.42)' : 'rgba(132, 102, 62, 0.55)'
  ctx.lineWidth = 2.5
  ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2)
  ctx.lineWidth = 1
  ctx.strokeRect(pad + 20, pad + 20, W - (pad + 20) * 2, H - (pad + 20) * 2)

  // 2. Left panoramic horizontal handscroll panel (preserves wide landmarks like twin islands & bridges!)
  const artX = pad + 44
  const artW = 948
  const artH = 560
  const artY = pad + 112

  ctx.save()
  ctx.beginPath()
  ctx.rect(artX, artY, artW, artH)
  ctx.clip()

  // Cover-fit crop
  const scale = Math.max(artW / cover.naturalWidth, artH / cover.naturalHeight)
  const dw = cover.naturalWidth * scale
  const dh = cover.naturalHeight * scale
  ctx.drawImage(cover, artX + (artW - dw) * 0.5, artY + (artH - dh) * 0.5, dw, dh)

  // Subtle atmosphere tint matching player's chosen 天时
  if (atmosphere === 'night') {
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = 'rgba(48, 76, 108, 0.78)'
    ctx.fillRect(artX, artY, artW, artH)
    ctx.globalCompositeOperation = 'source-over'
    // Painted moon accent
    ctx.fillStyle = 'rgba(255, 245, 218, 0.92)'
    ctx.beginPath()
    ctx.arc(artX + artW * 0.78, artY + artH * 0.22, 26, 0, Math.PI * 2)
    ctx.fill()
  } else if (atmosphere === 'rain') {
    ctx.fillStyle = 'rgba(210, 218, 216, 0.22)'
    ctx.fillRect(artX, artY, artW, artH)
  }

  // Soft interior scroll vignette
  const vig = ctx.createRadialGradient(
    artX + artW * 0.5,
    artY + artH * 0.5,
    artH * 0.28,
    artX + artW * 0.5,
    artY + artH * 0.5,
    artW * 0.65,
  )
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, isNight ? 'rgba(10,18,26,0.42)' : 'rgba(46,36,20,0.22)')
  ctx.fillStyle = vig
  ctx.fillRect(artX, artY, artW, artH)
  ctx.restore()

  // Crisp gold/ink inner mat around painting
  const inkMain = isNight ? '#f6ebd4' : '#232824'
  const inkSoft = isNight ? 'rgba(240, 228, 200, 0.74)' : '#5d574a'
  const atmMeta = ATMOSPHERES.find((a) => a.id === atmosphere)
  ctx.strokeStyle = isNight ? 'rgba(226, 205, 162, 0.45)' : 'rgba(116, 90, 54, 0.55)'
  ctx.lineWidth = 2
  ctx.strokeRect(artX, artY, artW, artH)

  // Subtle mounting header bar above the horizontal scroll
  ctx.fillStyle = inkSoft
  ctx.font = '15px "Songti SC", "STSong", Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`丹 青 诗 卷  ·  馆 藏 传 世 卧 游 笺`, artX, artY - 18)

  // Provenance caption directly below painting
  ctx.fillStyle = inkMain
  ctx.font = '600 24px "Songti SC", "STSong", Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(
    `${scroll.dynasty} · ${scroll.artist}《${scroll.painting}》（${scroll.year}）`,
    artX,
    artY + artH + 24,
  )

  ctx.fillStyle = inkSoft
  ctx.font = '17px "Songti SC", "STSong", Georgia, serif'
  ctx.fillText(
    `${scroll.museum} · ${scroll.artStyle} · 天时：${atmMeta?.poeticName ?? '晴岚'}`,
    artX,
    artY + artH + 62,
  )

  // 3. Right 32% Colophon Panel: Right-to-Left Vertical Calligraphy & Vermilion Leisure Seal
  const colLeft = artX + artW + 46
  const colRight = W - pad - 54
  const colCenter = (colLeft + colRight) * 0.5

  // Delicate vertical hairline divider
  ctx.strokeStyle = isNight ? 'rgba(226, 205, 162, 0.22)' : 'rgba(132, 102, 62, 0.28)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(colLeft - 22, artY + 10)
  ctx.lineTo(colLeft - 22, H - pad - 54)
  ctx.stroke()

  // Title & poet vertically on far right (using authentic vertical book brackets ︽︾)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const poemTitleColX = colRight - 22
  const colTop = pad + 64
  drawVerticalColumn(ctx, `︽${scroll.poem}︾`, poemTitleColX, colTop, 34, {
    font: '28px "Scroll Brush", "STKaiti", serif',
    color: '#a93424',
  })
  drawVerticalColumn(ctx, `${scroll.poemDynasty}·${scroll.poet}`, poemTitleColX - 42, colTop + 12, 24, {
    font: '18px "Songti SC", "STSong", serif',
    color: inkSoft,
  })

  // Vertical right-to-left poem lines (stops 0..3)
  const lines = scroll.stops.map((s) => s.line)
  const startLineX = poemTitleColX - 102
  const colSpacing = 54
  lines.forEach((line, idx) => {
    const cx = startLineX - idx * colSpacing
    const chars = Array.from(line)
    const eyeLine = scroll.poeticEye.line === line
    chars.forEach((ch, ci) => {
      const cy = colTop + 26 + ci * 46
      const isEye = eyeLine && ci === scroll.poeticEye.eyeIndex
      if (isEye) {
        // Subtle cinnabar ring around the refined poetic eye!
        ctx.strokeStyle = 'rgba(169, 52, 36, 0.65)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(cx, cy, 21, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = isEye ? '#b53a26' : inkMain
      ctx.font = '34px "Scroll Brush", "STKaiti", serif'
      ctx.fillText(ch, cx, cy)
    })
  })

  // Bottom-right Poetic Eye note + Vermilion Leisure Seal + Completion stats
  const footerY = H - pad - 210
  ctx.strokeStyle = isNight ? 'rgba(226, 205, 162, 0.25)' : 'rgba(132, 102, 62, 0.3)'
  ctx.beginPath()
  ctx.moveTo(colLeft, footerY)
  ctx.lineTo(colRight, footerY)
  ctx.stroke()

  const eyeOrig = scroll.poeticEye.choices.find((c) => c.isOriginal)
  ctx.textAlign = 'left'
  ctx.fillStyle = inkSoft
  ctx.font = '15px "Songti SC", "STSong", serif'
  if (eyeOrig) {
    ctx.fillText(`诗眼定稿：「${eyeOrig.char}」· ${eyeOrig.moodTag.split(' · ')[0]}`, colLeft, footerY + 28)
  }

  const statParts: string[] = ['丹青诗卷']
  if (typeof pickedCount === 'number') statParts.push(`亲拾 ${pickedCount} 字`)
  if (typeof dodges === 'number' && dodges > 0) statParts.push(`轻避 ${dodges} 处`)
  if (flawless) statParts.push('无伤雅行')
  if (typeof score === 'number') statParts.push(`${score} 分`)
  ctx.fillText(statParts.join(' · '), colLeft, footerY + 58)

  // Hand-carved Vermilion Square Leisure Seal (朱砂闲章)
  const sealSize = 74
  const sealX = colCenter - sealSize * 0.5
  const sealY = footerY + 86
  ctx.save()
  ctx.translate(sealX + sealSize * 0.5, sealY + sealSize * 0.5)
  ctx.rotate(-0.05)
  ctx.fillStyle = '#a83422'
  ctx.beginPath()
  ctx.roundRect(-sealSize * 0.5, -sealSize * 0.5, sealSize, sealSize, 6)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 236, 212, 0.72)'
  ctx.lineWidth = 2
  ctx.strokeRect(-sealSize * 0.5 + 5, -sealSize * 0.5 + 5, sealSize - 10, sealSize - 10)
  ctx.fillStyle = '#fff5e4'
  ctx.font = '32px "Scroll Brush", "STKaiti", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const sealChars = Array.from(seal)
  ctx.fillText(sealChars[0] ?? '', 0, -14)
  ctx.fillText(sealChars[1] ?? '', 0, 18)
  ctx.restore()

  return canvas
}

function drawVerticalColumn(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  stepY: number,
  style: { font: string; color: string },
) {
  ctx.save()
  ctx.fillStyle = style.color
  ctx.font = style.font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  Array.from(text).forEach((ch, idx) => {
    ctx.fillText(ch, x, startY + idx * stepY)
  })
  ctx.restore()
}

export async function exportKeepsakePng(opts: KeepsakeOptions): Promise<void> {
  const canvas = await renderKeepsakeCanvas(opts)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Unable to export keepsake PNG')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `丹青诗卷-${opts.scroll.painting}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
