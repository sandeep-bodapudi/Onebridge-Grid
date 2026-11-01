export type PostType = 'update' | 'product' | 'project' | 'hiring' | 'event' | 'certificate';
export type PostVisibility = 'public' | 'followers';
export type PostStatus = 'published' | 'held' | 'removed' | 'deleted';
export type ReactionKind = 'like' | 'insightful' | 'celebrate';

export interface PostProps {
  id: string;
  authorType: 'member' | 'company';
  authorId: string;
  tenantId?: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  isVerifiedAuthor: boolean;
  type: PostType;
  text: string;
  mediaUrls?: string[];
  documentUrl?: string;
  videoUrl?: string;
  linkPreview?: {
    url: string;
    title?: string;
    description?: string;
    image?: string;
    siteName?: string;
  };
  hashtags?: string[];
  mentions?: string[];
  visibility: PostVisibility;
  status: PostStatus;
  allowComments: boolean;
  commentCount: number;
  reactionCounts: {
    like: number;
    insightful: number;
    celebrate: number;
  };
  label?: 'Suggested' | 'Promoted';
  editedAt?: string;
  createdAt: string;
}

export interface CommentProps {
  id: string;
  postId: string;
  authorType: 'member' | 'company';
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  isVerifiedAuthor: boolean;
  text: string;
  createdAt: string;
}

export interface ReactionProps {
  id: string;
  postId: string;
  memberId: string;
  kind: ReactionKind;
  createdAt: string;
}

export interface PostDraftProps {
  id: string;
  authorType: 'member' | 'company';
  authorId: string;
  tenantId?: string;
  triggerType: 'catalogue_added' | 'portfolio_added' | 'seat_claimed' | 'event_qr_created' | 'kyb_verified';
  title: string;
  suggestedType: PostType;
  suggestedText: string;
  entityId?: string;
  createdAt: string;
}
