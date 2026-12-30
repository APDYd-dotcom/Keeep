import { api } from '@/lib/api';

const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const billingApi = {
  checkout: (interval: 'month' | 'year') => post<{ url: string }>('/billing/create-checkout-session', { interval }),
  portal: () => post<{ url: string }>('/billing/create-portal-session'),
};

/** Only follow redirects to Stripe-hosted pages. */
export function goToStripe(url: string) {
  const { protocol, hostname } = new URL(url);
  if (protocol !== 'https:' || !(hostname === 'stripe.com' || hostname.endsWith('.stripe.com'))) {
    throw new Error('Unexpected billing URL');
  }
  window.location.assign(url);
}
