import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { AboutPage } from './pages/AboutPage'
import { BasketPage } from './pages/BasketPage'
import { ContactPage } from './pages/ContactPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductDetailsPage } from './pages/ProductDetailsPage'
import { ShopPage } from './pages/ShopPage'
import { BasketProvider } from './store/BasketContext'

const CustomDesignPage = lazy(() => import('./pages/CustomDesignPage').then((module) => ({ default: module.CustomDesignPage })))
const DesignerPage = lazy(() => import('./pages/DesignerPage').then((module) => ({ default: module.DesignerPage })))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  return null
}

function RoutedSite() {
  const location = useLocation()
  const isDesigner = location.pathname === '/designer'
  return (
    <div className="site-shell bg-ink text-white">
      <ScrollToTop />
      {!isDesigner && <Header />}
      <main className="page-transition" key={location.pathname}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/custom-design" element={<Suspense fallback={<div className="page-loading">Opening the design studio…</div>}><CustomDesignPage /></Suspense>} />
          <Route path="/designer" element={<Suspense fallback={<div className="page-loading">Opening the 3D editor…</div>}><DesignerPage /></Suspense>} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/basket" element={<BasketPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isDesigner && <Footer key={location.pathname} />}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <BasketProvider>
        <RoutedSite />
      </BasketProvider>
    </BrowserRouter>
  )
}
