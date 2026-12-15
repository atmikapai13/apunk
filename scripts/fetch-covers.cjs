// Looks up a cover image for every book in src/data/books.json and caches the results in src/data/covers.json,
// keyed by the book's title. Only titles without a cover are fetched, so re-runs are fast and offline-safe.
// books.json is regenerated from the sheet on every build, which is why covers live in their own file.
// Covers come from Google Books (key in .env as google_books_api): the top-ranked English edition that matches title and author.
// To fix a wrong match, set that title's entry in covers.json by hand: { "cover": "https://..." } (it won't be overwritten).
const fs = require('fs')
const path = require('path')

const dataDir = path.join(__dirname, '..', 'src/data')
const booksPath = path.join(dataDir, 'books.json')
const coversPath = path.join(dataDir, 'covers.json')

try { process.loadEnvFile(path.join(__dirname, '..', '.env')) } catch {}
const googleKey = process.env.google_books_api?.trim()
// The key is restricted to atmikapai.dev in Google Cloud, which checks the Referer header; a Node script sends none, so set it.
const GOOGLE_HEADERS = { Referer: 'https://atmikapai.dev/' }

const read = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fallback } }
const getJson = async (url, options) => {
  const res = await fetch(url, options)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// The sheet records NYPL authors as "Last, First" and sometimes adds "(Translation by ...)"
const cleanAuthor = a => {
  if (!a) return ''
  const name = a.replace(/\(.*?\)/g, '').trim()
  const [last, first] = name.split(', ')
  return first ? `${first} ${last}` : name
}
// "Title: Subtitle" matches more reliably as just "Title"
const shortTitle = t => t.split(':')[0].replace(/\s+and\s+.*Revisited$/i, '').trim()

const norm = t => t.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
// "Days & Night in the Forest" should match "Days and Nights in the Forest": compare titles with "&" spelled out and plural s dropped
const stem = t => norm(t).split(' ').map(w => w.length > 3 ? w.replace(/s$/, '') : w).join(' ')
// "What Art Does" matches "What Art Does: An Unfinished Theory" (and vice versa), but not an unrelated title that merely contains it
const sameTitle = (a, b) => {
  const [x, y] = [stem(a), stem(b)]
  return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')
}
const lastName = a => norm(a).split(' ').pop()

// Study guides, summaries and other not-the-book titles that share the real title
const JUNK = /\b(study guide|summary|analysis|cliffs?notes|sparknotes|workbook|companion|lesson plan|teaching|screenplay|libretto|film|movie)\b/i
const translatorOf = a => /translat\w* by ([^)]+)/i.exec(a || '')?.[1]?.trim()

// Searches English print books by title and the author's last name, keeps only results that really are this book,
// and returns the cover of Google's top-ranked match. If the sheet names a translator, that edition is preferred.
async function googleBooks(title, author, rawAuthor) {
  const last = author ? lastName(author) : null
  const translator = translatorOf(rawAuthor)
  // Narrowest query first; if it finds nothing usable, loosen it (a translator or a quoted phrase can exclude the right book).
  const queries = [
    [`intitle:"${title}"`, last && `inauthor:"${last}"`, translator && `"${translator}"`],
    [`intitle:"${title}"`, last && `inauthor:"${last}"`],
    [title, last],
  ].map(parts => parts.filter(Boolean).join(' '))

  for (const q of [...new Set(queries)]) {
    const url = new URL('https://www.googleapis.com/books/v1/volumes')
    url.searchParams.set('q', q)
    url.searchParams.set('printType', 'books')
    url.searchParams.set('langRestrict', 'en')
    url.searchParams.set('maxResults', '40')
    if (googleKey) url.searchParams.set('key', googleKey)
    const { items = [] } = await getJson(url, { headers: GOOGLE_HEADERS })
    const books = items
      .map(i => i.volumeInfo || {})
      .filter(v => v.imageLinks?.thumbnail && sameTitle(v.title || '', title) && !JUNK.test(`${v.title} ${v.subtitle || ''}`))
      .filter(v => !last || (v.authors || []).some(n => norm(n).includes(last)))
    if (books.length === 0) continue
    // Results come in Google's relevance order, so the first survivor is its top-ranked match; if the sheet names a
    // translator, the top-ranked edition mentioning them wins.
    const byTranslator = translator ? books.filter(v => norm(`${v.description || ''} ${(v.authors || []).join(' ')}`).includes(norm(translator))) : []
    return { cover: (byTranslator[0] || books[0]).imageLinks.thumbnail.replace(/^http:/, 'https:') }
  }
  return null
}

async function lookup({ title, author: rawAuthor }) {
  const a = cleanAuthor(rawAuthor)
  const t = shortTitle(title)
  // Always keep the author in the match; only the title is relaxed to its short form.
  for (const tt of [...new Set([title, t])]) {
    try {
      const found = await googleBooks(tt, a, rawAuthor)
      if (found) return found
    } catch (err) {
      console.log(`  Google Books failed for "${tt}": ${err.message}`)
    }
  }
  return { cover: null }
}

async function main() {
  const covers = read(coversPath, {})
  const books = read(booksPath, []).filter((b, i, all) => !covers[b.title]?.cover && all.findIndex(x => x.title === b.title) === i)
  for (const book of books) {
    covers[book.title] = await lookup(book)
    console.log(`${covers[book.title].cover ? 'ok       ' : 'no cover '} ${book.title}`)
  }
  fs.writeFileSync(coversPath, JSON.stringify(covers, null, 2) + '\n')
  console.log(`covers.json written: ${Object.keys(covers).length} titles`)
}

main()
