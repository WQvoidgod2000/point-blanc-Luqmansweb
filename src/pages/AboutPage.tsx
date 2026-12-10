import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageIntro } from '../components/PageIntro'
import { RevealHeading } from '../components/RevealHeading'

export function AboutPage() {
  return <div className="inner-page section-wrap about-page">
    <PageIntro eyebrow="ABOUT MAKERX" title={<>Making room<br />for <span>new ideas.</span></>} description="MAKERX is a 3D-printing studio and design project exploring how digital making can shape thoughtful objects for everyday life." />
    <div className="about-hero-image"><img src="https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1800&q=85" alt="Creative work in a light-filled studio" /></div>
    <section className="about-statement"><p className="eyebrow"><span className="eyebrow-line" /> WHAT WE BELIEVE</p><RevealHeading as="h2">Good design begins with <span>curiosity.</span></RevealHeading><p>We’re interested in the space where a digital idea becomes a physical presence: how a line becomes an edge, how a texture changes the way something feels, and how a useful thing can also bring a little joy.</p></section>
    <div className="about-columns">
      <article><span>01 / PHILOSOPHY</span><RevealHeading as="h3">Keep asking why.</RevealHeading><p>Every project begins with a question. What does this object need to do? What might it feel like? What could be simpler, more expressive, or more human?</p></article>
      <article><span>02 / DESIGN</span><RevealHeading as="h3">Shape with intention.</RevealHeading><p>Digital tools give us room to experiment with form. We use that freedom to explore useful, tactile ideas while keeping the person who will live with them in mind.</p></article>
      <article><span>03 / MAKING</span><RevealHeading as="h3">Build layer by layer.</RevealHeading><p>3D printing connects the screen to the physical world. Each project brings its own questions around materials, finish and production, considered from the start.</p></article>
    </div>
    <section className="about-cta"><RevealHeading as="h2">Curious about a project?</RevealHeading><Link reloadDocument className="text-link" to="/contact">Talk with us <ArrowUpRight size={16} /></Link></section>
  </div>
}
