export type Product = {
  id: string
  name: string
  category: string
  displayCategory?: string
  image: string
  imageAlt: string
  tone: string
  description: string
  finishOptions: string[]
  specifications: { label: string; value: string }[]
}

export const products: Product[] = [
  {
    id: 'contour-vessel',
    name: 'Contour Vessel',
    category: 'Objects',
    image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Sculptural ceramic vessel with a softly curved silhouette',
    tone: 'sand',
    description: 'A study in quiet curves and softened edges. The Contour Vessel explores the balance between a useful form and an object that simply feels good to live with.',
    finishOptions: ['Chalk', 'Stone', 'Terracotta'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Production', value: 'Details coming soon' }],
  },
  {
    id: 'arc-study',
    name: 'Arc Study',
    category: 'Desk',
    image: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Minimal sculptural object in a warm, quiet interior',
    tone: 'clay',
    description: 'A small architectural gesture for the everyday. Arc Study takes a simple line and gives it space to become something tactile.',
    finishOptions: ['Chalk', 'Stone', 'Terracotta'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Production', value: 'Details coming soon' }],
  },
  {
    id: 'form-no-03',
    name: 'Form No. 03',
    category: 'Lighting',
    displayCategory: 'Light',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Modern pendant light with a clean architectural shape',
    tone: 'stone',
    description: 'An exploration of light, volume and negative space. Form No. 03 brings a sculptural point of view to considered interiors.',
    finishOptions: ['Chalk', 'Graphite'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Lighting', value: 'Details coming soon' }],
  },
  {
    id: 'soft-structure',
    name: 'Soft Structure',
    category: 'Desk',
    image: 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Quiet workspace with tactile objects and natural light',
    tone: 'stone',
    description: 'A functional form study for the desk. Soft Structure is an invitation to bring more intention to the small rituals of a working day.',
    finishOptions: ['Chalk', 'Stone', 'Graphite'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Production', value: 'Details coming soon' }],
  },
  {
    id: 'orbit-light',
    name: 'Orbit Light',
    category: 'Lighting',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Sculptural pendant light against a dark interior',
    tone: 'clay',
    description: 'A circular silhouette with a soft, architectural presence. Orbit Light is a concept study in where useful lighting and sculptural form meet.',
    finishOptions: ['Chalk', 'Graphite'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Lighting', value: 'Details coming soon' }],
  },
  {
    id: 'form-fragment',
    name: 'Form Fragment',
    category: 'Objects',
    image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Hand-formed object with a sculptural silhouette',
    tone: 'sand',
    description: 'A playful interruption of everyday geometry. Form Fragment looks at the character that emerges when a simple shape is gently shifted.',
    finishOptions: ['Chalk', 'Terracotta'],
    specifications: [{ label: 'Material', value: 'To be confirmed' }, { label: 'Dimensions', value: 'To be confirmed' }, { label: 'Production', value: 'Details coming soon' }],
  },
]
