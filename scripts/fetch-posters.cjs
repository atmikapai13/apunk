// Looks up a TMDB poster for every film in src/data/movies.json and caches the results in src/data/posters.json,
// keyed by the film's title. Only titles missing from the cache are fetched, so re-runs are fast and offline-safe.
// movies.json is regenerated from the sheet on every build, which is why posters live in their own file.
// Needs `tmdb_api` in .env (a v3 API key or a v4 read access token). Without it, the existing cache is kept.
// To fix a wrong match, set that title's entry in posters.json by hand: { "id": 123, "poster": "/abc.jpg" } (it won't be overwritten).
const fs = require('fs')
const path = require('path')

const dataDir = path.join(__dirname, '..', 'src/data')
const moviesPath = path.join(dataDir, 'movies.json')
const postersPath = path.join(dataDir, 'posters.json')

try { process.loadEnvFile(path.join(__dirname, '..', '.env')) } catch {}
const key = process.env.tmdb_api?.trim()

const read = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fallback } }

async function search(title) {
  // A v4 token is a long JWT sent as a header; a v3 key is 32 hex characters sent as a query param.
  const isToken = key.length > 40
  const url = new URL('https://api.themoviedb.org/3/search/movie')
  url.searchParams.set('query', title)
  if (!isToken) url.searchParams.set('api_key', key)
  const res = await fetch(url, isToken ? { headers: { Authorization: `Bearer ${key}` } } : undefined)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const { results } = await res.json()
  // Results come most-relevant first; take the first one that actually has a poster.
  const hit = results.find(r => r.poster_path)
  return hit ? { id: hit.id, poster: hit.poster_path, matched: `${hit.title} (${(hit.release_date || '').slice(0, 4)})` } : { id: null, poster: null }
}

// Theater listings tack event text onto the title ("Boyhood 12th Anniversary", "Sentimental Value: Q&A with ...").
// If the full title finds nothing, retry with that text stripped.
const cleanTitle = t => t
  .replace(/\s*[:\-–+]\s*(Q&A|Special|Early Access).*$/i, '')
  .replace(/\s+(with|In-?Person|In-person)\b.*$/i, '')
  .replace(/\s*[-–]\s*(\d+mm|\d+(st|nd|rd|th)).*$/i, '')
  .replace(/\s+\d+(st|nd|rd|th) Anniversary.*$/i, '')
  .replace(/\s+(In-?Person\s+)?Q&A.*$/i, '')
  .replace(/^THE WEIGHT$/, 'The Weight')
  .trim()

async function lookup(title) {
  const found = await search(title)
  if (found.poster) return found
  const cleaned = cleanTitle(title)
  return cleaned && cleaned !== title ? search(cleaned) : found
}

async function main() {
  const posters = read(postersPath, {})
  if (!key) { console.log('No tmdb_api in .env, keeping existing posters.json'); return }

  // Titles with no poster are retried each run; hand-edited entries with a poster are never overwritten.
  const titles = [...new Set(read(moviesPath, []).map(m => m.title))].filter(t => !posters[t]?.poster)
  for (const title of titles) {
    try {
      posters[title] = await lookup(title)
      console.log(`${posters[title].poster ? 'ok     ' : 'no poster'} ${title}${posters[title].matched ? `  ->  ${posters[title].matched}` : ''}`)
    } catch (err) {
      console.log(`Could not look up "${title}" (${err.message}), will retry next run`)
    }
  }
  fs.writeFileSync(postersPath, JSON.stringify(posters, null, 2) + '\n')
  console.log(`posters.json written: ${Object.keys(posters).length} titles`)
}

main()
