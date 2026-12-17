import { useEffect, useRef } from 'react'
import styles from './StickyBand.module.css'

// A band of content pinned to the top of the window on desktop while the page scrolls underneath it, with a soft
// fade below it once the page has scrolled. Use it for the first block of a page, e.g. the Home photo or the Media
// intro note. Pass `className` for page-specific spacing.
const FADE_DISTANCE = 30 // px of scrolling over which the fade goes from invisible to full

export default function StickyBand({ className = '', children }) {
  // The fade under the band grows with the scroll distance (--fade, 0 to 1) instead of switching on at the first pixel,
  // so at the very top of the page it's invisible and doesn't dim the first line of content just below the band.
  const ref = useRef(null)
  useEffect(() => {
    const onScroll = () => ref.current?.style.setProperty('--fade', Math.min(1, window.scrollY / FADE_DISTANCE))
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return <div ref={ref} className={`${styles.band} ${className}`}>{children}</div>
}
