import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { RevealHeading } from './RevealHeading'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> THE NEXT FORM IS YOURS</p>
          <RevealHeading as="h2">Have an idea?<br /><span>Let’s shape it.</span></RevealHeading>
        </div>
        <Link reloadDocument className="footer-contact" to="/custom-design">Start a conversation <ArrowUpRight size={18} /></Link>
      </div>
      <div className="footer-bottom">
        <Logo />
        <p>Thoughtfully made, one layer at a time.</p>
        <div className="footer-links"><Link reloadDocument to="/shop">Shop</Link><Link reloadDocument to="/custom-design">Custom design</Link><Link reloadDocument to="/about">About</Link><Link reloadDocument to="/contact">Contact</Link></div>
        <span className="copyright">© MAKERX 2026</span>
      </div>
    </footer>
  )
}
