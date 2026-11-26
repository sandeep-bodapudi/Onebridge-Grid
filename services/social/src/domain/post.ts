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
  userReaction?: ReactionKind;
  repostOfPostId?: string;
  repostType?: 'instant' | 'quote';
  repostComment?: string;
  repostCount?: number;
  originalPost?: PostProps;
  poll?: {
    question: string;
    options: Array<{
      id: string;
      text: string;
      votes: number;
    }>;
    closesAt?: string;
    totalVotes: number;
    voters?: Record<string, string>; // memberId -> optionId
    userVotedOptionId?: string;
  };
  actionCta?: {
    type: 'enquire' | 'request_quote' | 'book_call' | 'view_catalogue';
    label: string;
    targetUrl?: string;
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
