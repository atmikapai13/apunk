import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import StickyBand from '../components/StickyBand'
import MobileHeader from '../components/MobileHeader'
import movies from '../data/movies.json'
import posters from '../data/posters.json'
import covers from '../data/covers.json'
import books from '../data/books.json'
import articles from '../data/articles.json'
import styles from './Media.module.css'


// Finder-style view icons: outlined 2x2 squares for posters, bullets with lines for the list
function PostersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.7" y="1.7" width="4.8" height="4.8" rx="1.3" />
      <rect x="9.5" y="1.7" width="4.8" height="4.8" rx="1.3" />
      <rect x="1.7" y="9.5" width="4.8" height="4.8" rx="1.3" />
      <rect x="9.5" y="9.5" width="4.8" height="4.8" rx="1.3" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5.6 3.2h8.6M5.6 8h8.6M5.6 12.8h8.6" />
      <path d="M1.8 3.2h.1M1.8 8h.1M1.8 12.8h.1" strokeWidth="2" />
    </svg>
  )
}

const VIEWS = {
  posters: ['Poster view', PostersIcon],
  list: ['List view', ListIcon],
}

// The posters | list icon buttons at the right of the category line.
// Outside list view they're nudged 6px right so the last icon lines up with the grid and the year tabs.
function ViewSwitch({ label, options, view, onChange }) {
  return (
    <div className={`${styles.viewToggle} ${view !== 'list' ? styles.viewTogglePosters : ''}`} role="group" aria-label={label}>
      {options.map(v => {
        const [name, Icon] = VIEWS[v]
        return (
          <button
            key={v}
            type="button"
            className={`${styles.viewButton} ${view === v ? styles.viewButtonActive : ''}`}
            aria-pressed={view === v}
            aria-label={name}
            title={name}
            onClick={() => onChange(v)}
          >
            <Icon />
          </button>
        )
      })}
    </div>
  )
}

const POSTER_URL = 'https://image.tmdb.org/t/p/w342'
const POSTER_URL_LARGE = 'https://image.tmdb.org/t/p/w500' // the 2x2 posters are shown bigger, so they get a sharper image

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Dates are read from the ISO string directly to avoid timezone shifts.
// A year-only date ("2025") files the entry under that year with no day shown; a month-only one ("2025-03") shows just the month.
function formatDay(iso) {
  const [, m, d] = iso.split('-').map(Number)
  if (!m) return ''
  return d ? `${MONTHS[m - 1]} ${d}` : MONTHS[m - 1]
}

// The books sheet records NYPL authors as "Last, First"
function formatAuthor(author) {
  const [last, first] = author.split(', ')
  return first ? `${first} ${last}` : author
}

// Articles published in an earlier year than I read them say so: "written October 2025"
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function writtenNote({ date, year }) {
  if (!date || !year || date.slice(0, 4) === year) return null
  const [y, m] = date.split('-').map(Number)
  return m ? `${FULL_MONTHS[m - 1]} ${y}` : String(y)
}

// Groups entries by year, newest year first. Articles carry the year I read them (`year`); everything else goes by
// its date. Entries with neither (books on loan right now) belong to this year.
function groupByYear(entries) {
  const thisYear = String(new Date().getFullYear())
  const years = {}
  for (const entry of entries) {
    const year = entry.year || (entry.date ? entry.date.slice(0, 4) : thisYear)
    ;(years[year] ||= []).push(entry)
  }
  return years
}

// The list shows the month only, once at the first entry of each month. Entries without a month (undated loans, year-only dates) show nothing.
function monthLabel(list, i) {
  const month = list[i].date?.slice(0, 7)
  const prev = i > 0 ? list[i - 1].date?.slice(0, 7) : undefined
  return month && month !== prev ? month : null
}

// showDate={false} drops the date column entirely (books and articles list no dates)
function Entry({ date, showDate = true, children }) {
  return (
    <li className={styles.entry}>
      {showDate && <span className={styles.date}>{date ? formatDay(date) : ''}</span>}
      <span className={styles.body}>{children}</span>
    </li>
  )
}

// The Films poster view. It starts blank except for the latest film and the tiles touching it; moving the cursor
// over a tile shows that film's poster and the tiles touching it, and everything else stays blank. Posters stay
// revealed once they've been shown, so the page fills in wherever the cursor has been. "Touching" is geometric
// (tiles whose boxes meet or overlap the hovered one's, corners included), so it works with the mixed tile sizes.
// Only moving the cursor reveals: scrolling past a still cursor doesn't. On touch screens there is no hover, so posters
// reveal as they scroll into view instead (and stay revealed). With `scrollOnly` (Books) that scroll reveal is all there
// is: a hover device just shows every poster.
function RevealGrid({ items, gridClass, renderTile, scrollOnly = false }) {
  const listRef = useRef(null)
  const lastPointer = useRef(null) // where the cursor was at the last pointer event
  const [visited, setVisited] = useState(() => new Set([0])) // tiles the cursor has been on; the latest film counts as visited
  const [revealed, setRevealed] = useState(() => new Set([0]))
  // Touch screens have no hover, so there posters reveal as they scroll into view instead
  const [touch] = useState(() => window.matchMedia('(hover: none)').matches)
  const [seen, setSeen] = useState(() => new Set())

  // returns the same Set when nothing is new, so moving within a tile doesn't re-render
  const visit = useCallback(i => setVisited(prev => (prev.has(i) ? prev : new Set(prev).add(i))), [])

  // Revealed = every visited tile plus the tiles touching it. Recompute when something new is visited and when the layout
  // changes (the columns change with the window width), since "touching" depends on where the tiles are.
  useLayoutEffect(() => {
    if (scrollOnly) return
    const compute = () => {
      const tiles = [...listRef.current.children]
      const rects = tiles.map(t => t.getBoundingClientRect())
      const near = 12 // a bit more than the 10px gap between tiles
      const set = new Set()
      visited.forEach(index => {
        const box = rects[index]
        if (!box) return
        set.add(index)
        rects.forEach((r, i) => {
          if (r.left < box.right + near && r.right > box.left - near && r.top < box.bottom + near && r.bottom > box.top - near) set.add(i)
        })
      })
      setRevealed(set)
    }
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [visited, items, scrollOnly])

  useEffect(() => {
    if (!touch) return
    const tiles = [...listRef.current.children]
    const observer = new IntersectionObserver(entries => {
      const now = entries.filter(e => e.isIntersecting).map(e => tiles.indexOf(e.target))
      if (!now.length) return
      now.forEach(i => observer.unobserve(tiles[i]))
      setSeen(prev => new Set([...prev, ...now]))
    }, { threshold: 0.2 }) // a poster reveals once a fifth of it is on screen, and stays revealed
    tiles.forEach(t => observer.observe(t))
    return () => observer.disconnect()
  }, [touch, items])

  const indexAt = (x, y) => {
    const tile = document.elementFromPoint(x, y)?.closest('li')
    return tile && listRef.current?.contains(tile) ? [...listRef.current.children].indexOf(tile) : -1
  }

  return (
    <div className={styles.mosaicWrap}>
      <ul
        ref={listRef}
        className={`${styles.posterGrid} ${scrollOnly && !touch ? '' : styles.revealGrid} ${gridClass}`}
        onPointerMove={e => {
          if (scrollOnly || e.pointerType === 'touch') return
          // Only a real cursor movement counts. Scrolling slides tiles under a still cursor, and browsers may fire a
          // pointer event afterwards at the same position; ignoring those keeps scrolling from revealing anything.
          const last = lastPointer.current
          lastPointer.current = { x: e.clientX, y: e.clientY }
          if (last && last.x === e.clientX && last.y === e.clientY) return
          const i = indexAt(e.clientX, e.clientY) // the gaps between tiles don't count
          if (i >= 0) visit(i)
        }}
        onPointerLeave={() => { lastPointer.current = null }}
      >
        {items.map((item, i) => renderTile(item, (touch ? seen : revealed).has(i) ? styles.revealed : '', () => visit(i)))}
      </ul>
    </div>
  )
}

const CATEGORIES = [['films', 'Films'], ['books', 'Books'], ['articles', 'Articles']]

export default function Media() {
  const filmsByYear = groupByYear(movies)
  const booksByYear = groupByYear(books)
  const articlesByYear = groupByYear(articles)
  const years = [...new Set([...Object.keys(filmsByYear), ...Object.keys(booksByYear), ...Object.keys(articlesByYear)])].sort().reverse()

  const [selected, setSelected] = useState(years[0])
  const [category, setCategory] = useState('films')
  const [view, setView] = useState('posters') // 'posters' | 'list'; one switch controls Films and Books (Articles are always a list)
  // Switching category or year starts the new list at its beginning: the tabs stay pinned, so scrolling to the top puts
  // the first entry right under them. Skipped on first load.
  // (A layout effect, so the scroll happens before the browser paints the swap; a later scroll left stale pixels of the old list behind.)
  const firstRender = useRef(true)
  useLayoutEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    window.scrollTo(0, 0)
  }, [category, selected])
  const byYear = { films: filmsByYear, books: booksByYear, articles: articlesByYear }
  // A category tab only shows for years that have entries in it. If the chosen category has none in the selected year,
  // fall back to the first that does (the choice itself is kept, so it comes back when a year has it again).
  const availableCategories = CATEGORIES.filter(([key]) => byYear[key][selected])
  const activeCategory = availableCategories.some(([key]) => key === category) ? category : availableCategories[0]?.[0]

  return (
    <div className={styles.center}>
      <MobileHeader page="media" />
      <div className={styles.layout}>
      <aside className={styles.intro}>
        <p>
          I'm experimenting with something new here, availed by consumer agents and coding on the fly.
          </p>
        <p>
          I've given my <a href="https://instinct.com/" target="_blank" rel="noreferrer">Instinct agent</a> access to my <a href="https://www.nypl.org/" target="_blank" rel="noreferrer">New York Public Library</a>, <a href="https://www.bklynlibrary.org/" target="_blank" rel="noreferrer">Brooklyn Public Library</a>, and <a href="https://www.amctheatres.com/amcstubs/a-list" target="_blank" rel="noreferrer">AMC A-List</a> accounts. I also share articles with it; I'm waiting on a secure Apple News connection. 
          </p>
          <p>
          Every month, my agent pulls my activity and keeps a running log:
          </p>
          
        
        <p>
          
        </p>
      </aside>
      <div className={styles.main}>
      <StickyBand className={styles.bandPad}>
        <div className={styles.tabBar}>
          <nav className={styles.yearTabs} aria-label="Year">
            {years.map(year => (
              <button
                key={year}
                type="button"
                className={`${styles.yearTab} ${year === selected ? styles.yearTabActive : ''}`}
                aria-pressed={year === selected}
                onClick={() => setSelected(year)}
              >
                {year}
              </button>
            ))}
          </nav>
          <div className={styles.categoryRow}>
            <nav className={`${styles.yearTabs} ${styles.categoryTabs}`} aria-label="Category">
              {availableCategories.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`${styles.yearTab} ${key === activeCategory ? styles.yearTabActive : ''}`}
                  aria-pressed={key === activeCategory}
                  onClick={() => setCategory(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
            {activeCategory !== 'articles' && (
              <ViewSwitch label="View" options={['posters', 'list']} view={view} onChange={setView} />
            )}
          </div>
        </div>
      </StickyBand>
      {years.filter(year => year === selected).map(year => (
        <section key={year} className={styles.year}>

          {activeCategory === 'films' && filmsByYear[year] && (
            <section className={styles.group}>
              {view === 'list' ? (
                <ul className={styles.list}>
                  {filmsByYear[year].map((m, i, list) => {
                    const { year: released, director } = posters[m.title] || {}
                    // director, then any festival or note: on a phone a second line like a book's "by author", on desktop the same line as the title
                    const second = [director && `Dir. ${director}`, m.festival && `(${m.festival})`, m.notes].filter(Boolean)
                    return (
                      <Entry key={m.title + m.date} date={monthLabel(list, i)}>
                        {m.title}
                        {released && <span className={styles.meta}> ({released})</span>}
                        {second.length > 0 && <span className={styles.filmSecond}>{second.join(' · ')}</span>}
                      </Entry>
                    )
                  })}
                </ul>
              ) : (
                // Mosaic: films with a note (a Q&A, live music...) or a festival take a 2x2 block, the rest are 1x1
                <RevealGrid
                  items={filmsByYear[year]}
                  gridClass={styles.mosaic}
                  renderTile={(m, revealedClass, onFocus) => {
                    const poster = posters[m.title]?.poster
                    const id = posters[m.title]?.id
                    const big = Boolean(m.notes || m.festival)
                    const caption = [m.title, m.theater, m.notes].filter(Boolean).join(' · ')
                    const card = poster ? (
                      <img src={(big ? POSTER_URL_LARGE : POSTER_URL) + poster} alt={m.title} loading="lazy" className={styles.posterImg} />
                    ) : (
                      <span className={styles.posterFallback}>{m.title}</span>
                    )
                    return (
                      <li key={m.title + m.date} className={`${styles.poster} ${big ? styles.posterBig : ''} ${revealedClass}`} onFocus={onFocus}>
                        {id ? (
                          <a href={`https://www.themoviedb.org/movie/${id}`} target="_blank" rel="noreferrer">{card}</a>
                        ) : card}
                        <span className={styles.posterCaption}>{caption}</span>
                      </li>
                    )
                  }}
                />
              )}
              {view !== 'list' && <p className={styles.attribution}>Note: Film posters from TMDB API but is not endorsed or certified by TMDB.</p>}
            </section>
          )}

          {activeCategory === 'books' && booksByYear[year] && (
            <section className={styles.group}>
              {view === 'list' ? (
                <ul className={styles.list}>
                  {booksByYear[year].map(b => (
                    <Entry key={b.title + (b.date || '')} showDate={false}>
                      {b.goodreads ? (
                        <a href={b.goodreads} target="_blank" rel="noreferrer" className={styles.articleLink}>
                          {b.title}
                          {b.author && <span className={styles.byline}>by {formatAuthor(b.author)}</span>}
                        </a>
                      ) : (
                        <>
                          {b.title}
                          {b.author && <span className={styles.byline}>by {formatAuthor(b.author)}</span>}
                        </>
                      )}
                    </Entry>
                  ))}
                </ul>
              ) : (
                <RevealGrid
                  items={booksByYear[year]}
                  gridClass={styles.books}
                  scrollOnly
                  renderTile={(b, revealedClass, onFocus) => {
                    const cover = covers[b.title]?.cover
                    const caption = [b.title, b.author && formatAuthor(b.author)].filter(Boolean).join(' · ')
                    const card = cover ? (
                      <img src={cover} alt={b.title} loading="lazy" className={styles.posterImg} />
                    ) : (
                      <span className={styles.posterFallback}>{b.title}</span>
                    )
                    return (
                      <li key={b.title + (b.date || '')} className={`${styles.poster} ${revealedClass}`} onFocus={onFocus}>
                        {b.goodreads ? (
                          <a href={b.goodreads} target="_blank" rel="noreferrer">{card}</a>
                        ) : card}
                        <span className={styles.posterCaption}>{caption}</span>
                      </li>
                    )
                  }}
                />
              )}
              {view !== 'list' && <p className={styles.attribution}>Note: Book covers sourced from Google Books API.</p>}
            </section>
          )}

          {activeCategory === 'articles' && articlesByYear[year] && (
            <section className={styles.group}>
              <ul className={styles.list}>
                {articlesByYear[year].map(a => (
                  <Entry key={a.url} showDate={false}>
                    {/* title and byline share one link, so hovering either highlights both */}
                    <a href={a.url} target="_blank" rel="noreferrer" className={styles.articleLink}>
                      <span className={styles.articleTitle}>{a.title}</span>
                      <span className={styles.byline}>
                        {a.author && <>by {a.author}</>}
                        {a.author && a.source && ' · '}
                        {a.source}
                        {writtenNote(a) && <> · written {writtenNote(a)}</>}
                      </span>
                    </a>
                  </Entry>
                ))}
              </ul>
            </section>
          )}
        </section>
      ))}
      <div className={styles.bottomFade} aria-hidden="true" />
      </div>
      </div>
    </div>
  )
}
