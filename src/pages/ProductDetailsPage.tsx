import { useState, type CSSProperties } from 'react'
import { ArrowLeft, Check, ShoppingBag } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { products } from '../data/products'
import { useBasket } from '../store/BasketContext'
import { NotFoundPage } from './NotFoundPage'
import { RevealHeading } from '../components/RevealHeading'

export function ProductDetailsPage() {
  const { id } = useParams()
  const product = products.find((item) => item.id === id)
  const [finish, setFinish] = useState(product?.finishOptions[0] ?? '')
  const [added, setAdded] = useState(false)
  const { addItem } = useBasket()
  const navigate = useNavigate()

  if (!product) return <NotFoundPage />

  const handleAdd = () => {
    addItem(product.id, finish)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1800)
  }

  return <div className="inner-page section-wrap product-detail-page">
    <Link reloadDocument to="/shop" className="back-link"><ArrowLeft size={15} /> Back to shop</Link>
    <div className="detail-layout">
      <div className="detail-image"><img src={product.image} alt={product.imageAlt} /></div>
      <div className="detail-copy">
        <p className="eyebrow"><span className="eyebrow-line" /> {product.category.toUpperCase()} · FORM STUDY</p>
        <RevealHeading as="h1">{product.name}</RevealHeading>
        <p className="detail-description">{product.description}</p>
        <div className="detail-option">
          <div className="option-heading"><span>Finish concept</span><span>{finish}</span></div>
          <div className="finish-options">{product.finishOptions.map((option, index) => <button className={finish === option ? 'finish-swatch selected' : 'finish-swatch'} style={{ '--swatch': ['#e8e4dc', '#a9a59e', '#ad6248', '#343434'][index % 4] } as CSSProperties} key={option} onClick={() => setFinish(option)} type="button" aria-label={`Select ${option} finish`} aria-pressed={finish === option}><span /></button>)}</div>
          <p className="option-note">Finish options are concepts and will be confirmed with the final product details.</p>
        </div>
        <button className="button button-primary detail-add" onClick={handleAdd} type="button">{added ? <>Added to basket <Check size={16} /></> : <>Add to basket <ShoppingBag size={16} /> </>}</button>
        {added && <Link reloadDocument className="text-link basket-followup" to="/basket">View basket <ArrowLeft className="flip-icon" size={14} /></Link>}
        <p className="detail-price-note">Pricing and final specifications are being confirmed. Adding this form to your basket saves your selection for an enquiry.</p>
        <div className="spec-list"><RevealHeading as="h2">Specifications</RevealHeading>{product.specifications.map((spec) => <div className="spec-row" key={spec.label}><span>{spec.label}</span><span>{spec.value}</span></div>)}</div>
        <button className="text-link detail-contact" type="button" onClick={() => navigate('/contact')}>Ask about this form <ArrowLeft className="flip-icon" size={14} /></button>
      </div>
    </div>
  </div>
}
