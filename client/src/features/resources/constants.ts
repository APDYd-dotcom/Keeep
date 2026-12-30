import type { LearningStatus, ResourceType } from '@/types/api';

export const RESOURCE_TYPES: { value: ResourceType; label: string; icon: string }[] = [
  { value: 'LINK', label: 'Link', icon: '🔗' },
  { value: 'PROMPT', label: 'Prompt', icon: '✨' },
  { value: 'NOTE', label: 'Note', icon: '📝' },
  { value: 'SNIPPET', label: 'Snippet', icon: '⌨️' },
];
export const TYPE_META = Object.fromEntries(RESOURCE_TYPES.map((t) => [t.value, t])) as Record<
  ResourceType,
  (typeof RESOURCE_TYPES)[number]
>;

export const STATUSES: { value: LearningStatus; label: string; class: string }[] = [
  { value: 'NOT_STARTED', label: 'Not started', class: 'bg-slate-100 text-slate-700' },
  { value: 'IN_PROGRESS', label: 'In progress', class: 'bg-amber-100 text-amber-800' },
  { value: 'COMPLETED', label: 'Completed', class: 'bg-emerald-100 text-emerald-800' },
  { value: 'REVIEW_LATER', label: 'Review later', class: 'bg-sky-100 text-sky-800' },
];
export const STATUS_META = Object.fromEntries(STATUSES.map((s) => [s.value, s])) as Record<
  LearningStatus,
  (typeof STATUSES)[number]
>;

/** "react, Vue ,vue" -> ["react", "vue"] */
export function parseTags(input: string): string[] {
  return [...new Set(input.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
}
