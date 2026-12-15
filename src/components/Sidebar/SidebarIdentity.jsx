import { Link } from 'react-router-dom'
import WarpName from './WarpName'
import LastUpdated from './LastUpdated'

export default function SidebarIdentity({ onNavigate }) {
  return (
    <div>
      <Link to="/" onClick={onNavigate} style={{ display: 'block', transform: 'none' }}><WarpName /></Link>{/* the name tilts itself on hover, so the link around it doesn't tilt too */}
      <LastUpdated />
    </div>
  )
}
