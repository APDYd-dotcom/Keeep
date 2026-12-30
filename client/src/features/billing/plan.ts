import type { User } from '@/types/api';

/** Display strings, e.g. "$6". Optional: the page works without them. */
export const PRICE_LABELS = {
  month: import.meta.env.VITE_PRO_PRICE_MONTHLY as string | undefined,
  year: import.meta.env.VITE_PRO_PRICE_YEARLY as string | undefined,
};

export const FREE_FEATURES = ['Up to 100 items', 'Links, prompts, notes, snippets', 'Search, collections and tags'];
export const PRO_FEATURES = ['Unlimited items', 'Everything in Free', 'Supports Keeep’s development'];

export function isPro(user: User | undefined) {
  return user?.plan === 'PRO';
}

export function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}
