import { notFound } from 'next/navigation';
import { ComponentGallery } from '../../../src/dev/ComponentGallery';

// Development only: a place to see every shared component in both looks. Not part of the product.
export const dynamic = 'force-dynamic';

export default function ComponentGalleryPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <ComponentGallery />;
}
