import { Minus, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageIntro } from '../components/PageIntro'
import { products } from '../data/products'
import { useBasket } from '../store/BasketContext'

export function BasketPage() {
  const { items, setQuantity, removeItem } = useBasket()
  const lines = items.map((line) => ({ ...line, product: products.find((product) => product.id === line.productId) })).filter((line) => line.product)

  return <div className="inner-page section-wrap basket-page">
    <PageIntro eyebrow="YOUR SELECTION" title={<>The basket,<br /><span>for now.</span></>} description="Keep track of the forms you’re interested in. Product details and pricing will be confirmed with your enquiry." />
    {lines.length === 0 ? <div className="basket-empty"><p>Your basket is empty.</p><Link reloadDocument className="button button-primary" to="/shop">Explore the shop</Link></div> : <div className="basket-layout">
      <div className="basket-lines">{lines.map((line) => line.product && <article className="basket-line" key={`${line.productId}-${line.finish}`}>
        <Link reloadDocument className="basket-thumb" to={`/product/${line.product.id}`}><img src={line.product.image} alt={line.product.imageAlt} /></Link>
        <div className="basket-item-info"><p className="eyebrow"><span className="eyebrow-line" /> {line.product.category.toUpperCase()}</p><Link reloadDocument to={`/product/${line.product.id}`} className="basket-item-name">{line.product.name}</Link><span className="basket-finish">Finish concept · {line.finish}</span><span className="basket-unit-price">Price to be confirmed</span></div>
        <div className="quantity-control" aria-label={`Quantity for ${line.product.name}`}><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(line.productId, line.finish, line.quantity - 1)}><Minus size={13} /></button><span>{line.quantity}</span><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(line.productId, line.finish, line.quantity + 1)}><Plus size={13} /></button></div>
        <button className="remove-item" type="button" onClick={() => removeItem(line.productId, line.finish)} aria-label={`Remove ${line.product.name}`}><Trash2 size={16} /></button>
      </article>)}</div>
      <aside className="basket-summary"><p className="eyebrow"><span className="eyebrow-line" /> SUMMARY</p><div className="summary-row"><span>Items</span><span>{items.reduce((sum, item) => sum + item.quantity, 0)}</span></div><div className="summary-row subtotal-row"><span>Subtotal</span><span>To be confirmed</span></div><p className="summary-note">Pricing and production details are confirmed after an enquiry. This basket does not place an order.</p><Link reloadDocument className="button button-primary" to="/contact">Ask about your selection</Link><Link reloadDocument className="summary-continue" to="/shop">Continue exploring</Link></aside>
    </div>}
  </div>
}
