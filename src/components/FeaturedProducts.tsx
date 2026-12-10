import { products } from '../data/products'
import { ProductCard } from './ProductCard'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RevealHeading } from './RevealHeading'

export function FeaturedProducts() {
  return (
    <section className="featured section-wrap mx-auto" id="shop">
      <div className="section-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> THE MAKERX EDIT</p>
          <RevealHeading as="h2">Considered forms.<br /><span>Everyday function.</span></RevealHeading>
        </div>
        <Link reloadDocument className="text-link view-all" to="/shop">View all objects <ArrowUpRight size={16} /></Link>
      </div>
      <div className="product-grid">
        {products.slice(0, 3).map((product, index) => <ProductCard product={product} index={index} key={product.id} />)}
      </div>
      <p className="product-note">A first look at forms in progress. Details coming soon.</p>
    </section>
  )
}
