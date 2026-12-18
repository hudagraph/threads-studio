export type MediaType = 'TEXT_POST' | 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';

export interface PostMetrics {
  views: number;
  likes: number;
  replies: number;
  reposts: number;
  quotes: number;
  shares: number;
}

export interface PostRecord {
  id: string;
  publishedAt: string;
  permalink: string;
  text: string;
  mediaType: MediaType;
  metrics: PostMetrics;
}

export interface AccountSnapshot {
  id: string;
  date: string;
  followers: number;
  views7d: number;
  views30d?: number;
  views90d?: number;
  linkClicks?: number;
  notes?: string;
}

export interface IdeaItem {
  id: string;
  text: string;
  replies: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AccountProfile {
  id: string;
  username: string;
  name: string;
  profilePictureUrl: string;
  customHeroUrl: string | null;
  syncedAt: string;
}

export type HeroIllustrationType = 'custom' | 'preset';

export interface StudioSettings {
  heroType: HeroIllustrationType;
  heroPresetId: string;
}

export interface WorkspaceData {
  posts: PostRecord[];
  snapshots: AccountSnapshot[];
  ideas: IdeaItem[];
}

export interface PostRates {
  interactions: number;
  engagementRate: number;
  replyRate: number;
  repostRate: number;
  shareRate: number;
}

export interface GroupBreakdown {
  label: string;
  count: number;
  totalViews: number;
  avgViews: number;
  avgEr: number;
  avgReplyRate: number;
}

export interface AnalyticsSummary {
  totalPosts: number;
  totalViews: number;
  avgViews: number;
  weightedEr: number;
  avgEr: number;
  avgReplyRate: number;
  avgRepostRate: number;
  totalInteractions: number;
  totalShares: number;
  latestFollowers: number | null;
  followerDelta: number;
  latestViews7d: number;
  latestViews30d: number;
  latestViews90d: number;
}
