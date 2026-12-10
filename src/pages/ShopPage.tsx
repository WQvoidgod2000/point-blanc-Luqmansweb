import { useMemo, useState } from 'react'
import { PageIntro } from '../components/PageIntro'
import { ProductCard } from '../components/ProductCard'
import { products } from '../data/products'

const categories = ['All objects', 'Objects', 'Lighting', 'Desk']

export function ShopPage() {
  const [category, setCategory] = useState('All objects')
  const [sort, setSort] = useState('featured')
  const filtered = useMemo(() => {
    const list = products.filter((product) => category === 'All objects' || product.category === category)
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'category') return [...list].sort((a, b) => a.category.localeCompare(b.category))
    return list
  }, [category, sort])

  return <div className="inner-page section-wrap">
    <PageIntro eyebrow="THE MAKERX EDIT" title={<>Objects with<br /><span>intention.</span></>} description="A growing collection of form studies and everyday objects. Explore the ideas taking shape at MAKERX." />
    <div className="catalog-controls">
      <div className="category-filters" aria-label="Filter by category">
        {categories.map((item) => <button className={category === item ? 'filter-chip active' : 'filter-chip'} key={item} onClick={() => setCategory(item)} type="button">{item}</button>)}
      </div>
      <label className="sort-control">Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="name">Name</option><option value="category">Category</option></select></label>
    </div>
    <p className="catalog-count">{filtered.length} {filtered.length === 1 ? 'FORM' : 'FORMS'}</p>
    <div className="product-grid catalog-grid">{filtered.map((product, index) => <ProductCard product={product} index={index} key={product.id} />)}</div>
    <p className="catalog-note">Product details, materials and pricing are being finalised. Contact us to discuss a piece or request a custom variation.</p>
  </div>
}
