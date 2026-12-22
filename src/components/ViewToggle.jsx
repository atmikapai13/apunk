import { Link } from 'react-router-dom'
import styles from './ViewToggle.module.css'
import { GridIcon, GalleryIcon } from './ViewIcons'

export default function ViewToggle({ current }) {
  return (
    <div className={styles.toggle}>
      <Link
        to="/projects-grid"
        className={`${styles.btn} ${current === 'grid' ? styles.active : ''}`}
        title="Card view"
      >
        <GridIcon />
      </Link>
      <Link
        to="/projects-carousel"
        className={`${styles.btn} ${current === 'gallery' ? styles.active : ''}`}
        title="Gallery view"
      >
        <GalleryIcon />
      </Link>
    </div>
  )
}
