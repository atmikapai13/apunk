// Draws the Local Guides badge shown on Contact as a Mondrian-style composition.
// The stats are read from the badge that localguides-ranking.com generates; the card itself is drawn here.
// Runs on every dev/build. If the download fails or their badge changes shape, the last saved copy stays in place.
const fs = require('fs')
const path = require('path')

const URL = 'https://www.localguides-ranking.com/badge/862243/en/default.svg'
const out = path.join(__dirname, '..', 'src/assets/local-guides-badge.svg')

// the site's theme colors (see the variables in src/index.css)
const BLUE = '#0000EE'   // --link
const BLACK = '#111111'  // --text
const MUTED = '#727272'  // --muted-text
const WHITE = '#f8fbfd'  // --bg

function readStats(svg) {
  const texts = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1].trim())
  const before = label => texts[texts.indexOf(label) - 1]
  const stats = {
    name: texts[0],
    level: texts.find(t => t.startsWith('Level')),
    updated: texts.find(t => t.startsWith('↻')),
    rank: texts.find(t => t.startsWith('#')),
    views: texts.includes('PHOTO VIEWS') && before('PHOTO VIEWS'),
    photos: texts.includes('PHOTOS') && before('PHOTOS'),
    points: texts.includes('POINTS') && before('POINTS'),
  }
  const missing = Object.keys(stats).filter(k => !stats[k])
  if (missing.length) throw new Error(`could not read ${missing.join(', ')} from their badge`)
  return stats
}

// The black background shows through the gaps between blocks as Mondrian's grid lines.
// Photo views gets the biggest block.
function draw({ name, level, updated, rank, views, photos, points }) {
  const block = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
  const text = (x, y, size, fill, content, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${content}</text>`
  const bold = 'font-weight="bold"'
  const centered = 'text-anchor="middle"'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="350" height="130" viewBox="0 0 350 130" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">
  ${block(0, 0, 350, 130, BLACK)}
  ${block(4, 4, 186, 122, BLUE)}
  ${text(16, 28, 16, WHITE, name, bold)}
  ${text(16, 92, 44, WHITE, views, bold)}
  ${text(17, 112, 11, WHITE, 'PHOTO VIEWS', bold)}
  ${block(194, 4, 152, 46, WHITE)}
  ${text(204, 22, 9, MUTED, 'LGR GLOBAL RANK', bold)}
  ${text(204, 41, 16, BLACK, rank, bold)}
  ${block(194, 54, 74, 40, WHITE)}
  ${text(231, 73, 14, BLACK, photos, `${bold} ${centered}`)}
  ${text(231, 86, 8, BLACK, 'PHOTOS', centered)}
  ${block(272, 54, 74, 40, WHITE)}
  ${text(309, 73, 14, BLACK, points, `${bold} ${centered}`)}
  ${text(309, 86, 8, BLACK, 'POINTS', centered)}
  ${block(194, 98, 152, 28, WHITE)}
  ${text(204, 116, 11, BLUE, level, bold)}
  ${text(338, 116, 9, MUTED, updated, 'text-anchor="end"')}
</svg>
`
}

async function main() {
  const res = await fetch(URL, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  fs.writeFileSync(out, draw(readStats(await res.text())))
}

main().catch(e => console.warn(`badge: kept the saved copy (${e.message})`))
