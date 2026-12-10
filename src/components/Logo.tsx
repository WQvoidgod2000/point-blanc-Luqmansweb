import { Link } from 'react-router-dom'

export function Logo() {
  return (
    <Link reloadDocument className="wordmark" to="/" aria-label="MAKERX home">
      MAKER<span>X</span>
    </Link>
  )
}
