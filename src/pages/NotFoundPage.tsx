import { Link } from 'react-router-dom'
import { RevealHeading } from '../components/RevealHeading'

export function NotFoundPage() {
  return <section className="inner-page section-wrap simple-page"><p className="eyebrow"><span className="eyebrow-line" /> 404 · FORM NOT FOUND</p><RevealHeading as="h1">This page is<br /><span>still taking shape.</span></RevealHeading><Link reloadDocument className="button button-primary" to="/shop">Explore the shop</Link></section>
}
