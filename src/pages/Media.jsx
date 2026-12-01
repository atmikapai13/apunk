import { useState } from 'react'
import StickyBand from '../components/StickyBand'
import MobileHeader from '../components/MobileHeader'
import movies from '../data/movies.json'
import books from '../data/books.json'
import articles from '../data/articles.json'
import styles from './Media.module.css'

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

export default function Media() {
  const filmsByYear = groupByYear(movies)
  const booksByYear = groupByYear(books)
  const articlesByYear = groupByYear(articles)
  const years = [...new Set([...Object.keys(filmsByYear), ...Object.keys(booksByYear), ...Object.keys(articlesByYear)])].sort().reverse()

  const [selected, setSelected] = useState(years[0])

  return (
    <div className={styles.center}>
      <MobileHeader page="media" />
      <StickyBand className={styles.intro}>
        <p>
          I'm experimenting with something new here, availed by consumer agents and coding on the fly.
        </p>
        <p>
          I've given my <a href="https://instinct.com/" target="_blank" rel="noreferrer">Instinct agent</a> access to my New York Public Library, Brooklyn Public Library, and AMC accounts, and every month it pulls my activity. I also share articles with it, and it keeps a running log.
        </p>
        <p>
          Here's a non-exhaustive list of my media consumption:
        </p>
      </StickyBand>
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
      {years.filter(year => year === selected).map(year => (
        <section key={year} className={styles.year}>

          {filmsByYear[year] && (
            <section className={styles.group}>
              <h3 className={styles.groupHeading}>Films</h3>
              <ul className={styles.list}>
                {filmsByYear[year].map((m, i, list) => (
                  <Entry key={m.title + m.date} date={monthLabel(list, i)}>
                    {m.title}
                    {m.theater && <span className={styles.meta}>, {m.theater}</span>}
                    {m.festival && <span className={styles.meta}> ({m.festival})</span>}
                  </Entry>
                ))}
              </ul>
            </section>
          )}

          {articlesByYear[year] && (
            <section className={styles.group}>
              <h3 className={styles.groupHeading}>Articles</h3>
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

          {booksByYear[year] && (
            <section className={styles.group}>
              <h3 className={styles.groupHeading}>Books</h3>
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
            </section>
          )}
        </section>
      ))}
    </div>
  )
}
