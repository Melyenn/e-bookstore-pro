import Stripe from 'stripe';
import { randomBytes } from 'node:crypto';
import { getEnv } from '../env';

let client: Stripe | undefined;

function stripe(): Stripe {
  if (!client) client = new Stripe(getEnv().STRIPE_SECRET_KEY!);
  return client;
}

/**
 * Creates a card-only EUR PaymentIntent. Without a Stripe key (local development only —
 * refused on Vercel by env.ts) a mock client secret is returned instead.
 */
export async function createPaymentIntent(amountCents: number, userId: string): Promise<string> {
  if (getEnv().paymentMode === 'mock') {
    return `mock_pi_${randomBytes(8).toString('hex')}_secret_mock`;
  }
  const intent = await stripe().paymentIntents.create({
    amount: amountCents,
    currency: 'eur',
    payment_method_types: ['card'],
    metadata: { userId },
  });
  return intent.client_secret!;
}
