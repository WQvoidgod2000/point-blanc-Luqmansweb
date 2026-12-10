import { useEffect, useRef, useState, type ReactNode } from 'react'

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

type RevealHeadingProps = {
  as: HeadingTag
  className?: string
  children: ReactNode
}

export function RevealHeading({ as, className = '', children }: RevealHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const Tag = as

  useEffect(() => {
    const heading = headingRef.current
    if (!heading) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting)
    }, { threshold: 0, rootMargin: '0px' })

    observer.observe(heading)
    return () => observer.disconnect()
  }, [])

  return <Tag ref={headingRef} className={`scroll-title ${className} ${isVisible ? 'is-visible' : ''}`.trim()}>{children}</Tag>
}
