export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  uptime: number;
}

export type Plan = 'FREE' | 'PRO';

/** Mirrors PublicUser in server/src/services/auth.service.ts */
export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  plan: Plan;
  /** Mirrors Stripe: active, trialing, past_due, canceled, unpaid, ... */
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasBillingAccount: boolean;
  createdAt: string;
}

export type ResourceType = 'LINK' | 'PROMPT' | 'NOTE' | 'SNIPPET';
export type LearningStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'REVIEW_LATER';

export interface TagRef {
  id: string;
  name: string;
  color: string | null;
}

/** Mirrors ResourceDto in server/src/services/resource.service.ts */
export interface Resource {
  id: string;
  type: ResourceType;
  title: string;
  url: string | null;
  description: string | null;
  content: string | null;
  language: string | null;
  thumbnailUrl: string | null;
  source: string | null;
  status: LearningStatus;
  rating: number | null;
  isFavorite: boolean;
  isPinned: boolean;
  isArchived: boolean;
  isTrashed: boolean;
  trashedAt: string | null;
  lastOpenedAt: string | null;
  collectionId: string | null;
  createdAt: string;
  updatedAt: string;
  tags: TagRef[];
}

export interface DuplicateRef {
  id: string;
  title: string;
  createdAt: string;
  isTrashed: boolean;
  isArchived: boolean;
}

export type ResourceView = 'all' | 'favorites' | 'archived' | 'trash';

export interface ResourceFilters {
  view: ResourceView;
  type?: ResourceType;
  status?: LearningStatus;
  tag?: string;
  sort?: 'newest' | 'oldest' | 'updated' | 'title';
  page?: number;
  pageSize?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ResourceInput {
  type?: ResourceType;
  title?: string;
  url?: string | null;
  description?: string | null;
  content?: string | null;
  language?: string | null;
  thumbnailUrl?: string | null;
  status?: LearningStatus;
  rating?: number | null;
  isFavorite?: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  collectionId?: string | null;
  tags?: string[];
}

/** Mirrors LinkMetadata in server/src/services/metadata.service.ts */
export interface LinkMetadata {
  fetched: boolean;
  url: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  siteName: string | null;
  source: string;
  suggestedTags: string[];
}

/** Mirrors SearchHit in server/src/services/search.service.ts */
export interface SearchHit {
  resource: Resource;
  /** Matched words are wrapped in ⟦ ⟧ markers (plain text, never HTML). */
  highlight: string | null;
}

export interface SearchResponse extends Paginated<SearchHit> {}

/** Mirrors server/src/services/collection.service.ts */
export interface Collection {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  position: number;
  createdAt: string;
  resourceCount: number;
}

export interface TagWithCount extends TagRef {
  resourceCount: number;
}

export interface Stats {
  totals: { items: number; favorites: number; archived: number; trashed: number; collections: number; tags: number };
  byType: Record<ResourceType, number>;
  byStatus: Record<LearningStatus, number>;
  thisWeek: { saved: number; opened: number };
  dailySaves: { day: string; count: number }[];
  plan: { name: Plan; used: number; limit: number | null };
  continueLearning: Resource[];
}
