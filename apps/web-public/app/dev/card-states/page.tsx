import { notFound } from 'next/navigation';
import { CardStates } from '../../../src/dev/CardStates';

// Development only: the visitor card in every state, for screenshots. Not part of the product.
export const dynamic = 'force-dynamic';

export default function CardStatesPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <CardStates />;
}
