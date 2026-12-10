import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Product } from '../data/products'
import { RevealHeading } from './RevealHeading'

export function ProductCard({ product, index }: { product: Product; index: number }) {
  return (
    <Link reloadDocument className={`product-card product-${product.tone}`} to={`/product/${product.id}`}>
      <div className="product-image-wrap">
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        <span className="product-number">{String(index + 1).padStart(2, '0')}</span>
        <span className="product-arrow"><ArrowUpRight size={17} /></span>
      </div>
      <div className="product-meta"><span>{(product.displayCategory ?? product.category).toUpperCase()} · {String(index + 1).padStart(2, '0')}</span><span>EXPLORE <ArrowUpRight size={12} /></span></div>
      <RevealHeading as="h3">{product.name}</RevealHeading>
    </Link>
  )
}
