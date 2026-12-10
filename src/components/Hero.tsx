import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RevealHeading } from './RevealHeading'

export function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-line" /> OBJECTS, REIMAGINED</p>
        <RevealHeading as="h1" className="stagger-title"><span className="title-line">Made layer</span><span className="title-line">by <em>layer.</em></span></RevealHeading>
        <div className="hero-bottom">
          <p className="hero-description">Thoughtful objects, built from the ground up. A new kind of making for a more considered world.</p>
          <div className="hero-ctas">
            <Link reloadDocument to="/shop" className="button button-primary bg-ember">Explore the collection <ArrowUpRight size={16} /></Link>
            <Link reloadDocument to="/custom-design" className="text-link">Make it yours <ArrowDownRight size={15} /></Link>
          </div>
        </div>
        <div className="hero-index"><span>01</span><span className="index-rule" /><span>03</span></div>
      </div>
      <div className="hero-visual" aria-label="Sculptural, 3D-printed object" role="img">
        <img src="https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=1800&q=90" alt="Abstract sculptural form displayed in soft light" />
        <div className="visual-caption"><span>FORM STUDY&nbsp; / &nbsp;001</span><span>FIG. 01</span></div>
        <div className="visual-mark" aria-hidden="true">M<span>.</span></div>
      </div>
      <div className="hero-side-note">DESIGNED TO BE KEPT&nbsp; · &nbsp;MADE TO ORDER</div>
    </section>
  )
}
