import { useState } from 'react'
import { Menu, ShoppingBag, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Logo } from './Logo'
import { useBasket } from '../store/BasketContext'

const links = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'Custom design', href: '/custom-design' },
  { label: 'About', href: '/about' },
]

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { count } = useBasket()

  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) => <NavLink reloadDocument key={link.label} to={link.href} end={link.href === '/'}>{link.label}</NavLink>)}
        </nav>
        <div className="header-actions">
          <Link reloadDocument className="bag-link" to="/basket" aria-label={`Shopping bag, ${count} items`} title="View basket">
            <ShoppingBag size={19} strokeWidth={1.5} />
            <span>Bag <span className="bag-count">({count})</span></span>
          </Link>
          <button className="menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
          </button>
        </div>
      </div>
      {menuOpen && <nav className="mobile-nav" aria-label="Mobile navigation">
        {links.map((link) => <NavLink reloadDocument key={link.label} to={link.href} end={link.href === '/'} onClick={() => setMenuOpen(false)}>{link.label}</NavLink>)}
        <Link reloadDocument to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
      </nav>}
    </header>
  )
}
