import { ulid } from 'ulid';
import { assertNoContactInfo, EventBus, PLAN_CONFIGS, Plan } from '@onebridge/shared';
import { PostProps, CommentProps, ReactionProps, PostDraftProps, ReactionKind, PostType, PostVisibility } from '../domain/post.js';
import {
  MongoPostRepository,
  MongoCommentRepository,
  MongoReactionRepository,
  MongoPostDraftRepository,
} from '../infrastructure/post-repositories.js';

export interface ActorInfo {
  type: 'member' | 'company';
  id: string;
  name?: string;
  handle?: string;
  avatarUrl?: string;
}

export interface CreatePostInput {
  type: PostType;
  text: string;
  mediaUrls?: string[];
  documentUrl?: string;
  videoUrl?: string;
  linkPreviewUrl?: string;
  hashtags?: string[];
  mentions?: string[];
  visibility?: PostVisibility;
  allowComments?: boolean;
  repostOfPostId?: string;
  repostComment?: string;
  poll?: {
    question: string;
    options: string[];
    durationDays?: number;
  };
  actionCta?: {
    type: 'enquire' | 'request_quote' | 'book_call' | 'view_catalogue';
    label: string;
    targetUrl?: string;
  };
}

export interface EditPostInput {
  text?: string;
  visibility?: PostVisibility;
  allowComments?: boolean;
}

export class PostService {
  constructor(
    private readonly postRepo: MongoPostRepository,
    private readonly commentRepo: MongoCommentRepository,
    private readonly reactionRepo: MongoReactionRepository,
    private readonly draftRepo: MongoPostDraftRepository,
    private readonly eventBus: EventBus,
    private readonly now: () => Date = () => new Date()
  ) {}

  async createPost(actor: ActorInfo, input: CreatePostInput, plan: Plan = 'starter'): Promise<PostProps> {
    assertNoContactInfo(input.text, 'Post');
    if (input.repostComment) {
      assertNoContactInfo(input.repostComment, 'Repost Comment');
    }

    const currentTime = this.now();
    const currentIso = currentTime.toISOString();

    // Enforce monthly post limits (e.g. Free plan has 2 posts per month limit)
    const limit = PLAN_CONFIGS[plan]?.limits.posts_per_month;
    if (limit !== null && limit !== undefined) {
      const monthStart = new Date(Date.UTC(currentTime.getUTCFullYear(), currentTime.getUTCMonth(), 1)).toISOString();
      const count = await this.postRepo.countAuthorPostsSince(actor.type, actor.id, monthStart);
      if (count >= limit) {
        throw new Error('Monthly post limit reached. Upgrade your plan to post more.');
      }
    }

    // Parse hashtags if not provided
    const hashtags = input.hashtags || Array.from(input.text.matchAll(/#(\w+)/g)).map((m) => m[1]);
    const mentions = input.mentions || Array.from(input.text.matchAll(/@(\w+)/g)).map((m) => m[1]);

    // Handle Poll validation and construction
    let poll: PostProps['poll'] | undefined;
    if (input.poll) {
      assertNoContactInfo(input.poll.question, 'Poll Question');
      for (let i = 0; i < input.poll.options.length; i++) {
        assertNoContactInfo(input.poll.options[i], `Poll Option ${i + 1}`);
      }
      const days = input.poll.durationDays || 3;
      const closesAt = new Date(currentTime.getTime() + days * 24 * 3600 * 1000).toISOString();
      poll = {
        question: input.poll.question,
        options: input.poll.options.map((opt, idx) => ({
          id: `opt_${idx + 1}`,
          text: opt,
          votes: 0,
        })),
        closesAt,
        totalVotes: 0,
        voters: {},
      };
    }

    // Handle Repost linking and increment
    let originalPost: PostProps | undefined;
    if (input.repostOfPostId) {
      const orig = await this.postRepo.findById(input.repostOfPostId);
      if (!orig || orig.status === 'deleted') {
        throw new Error('Original post not found');
      }
      originalPost = orig;
      await this.postRepo.incrementRepostCount(input.repostOfPostId, 1);
    }

    const post: PostProps = {
      id: ulid(),
      authorType: actor.type,
      authorId: actor.id,
      tenantId: actor.type === 'company' ? actor.id : undefined,
      authorName: actor.name || (actor.type === 'company' ? 'Company' : 'Member'),
      authorHandle: actor.handle || actor.id,
      authorAvatarUrl: actor.avatarUrl,
      isVerifiedAuthor: false,
      type: input.type,
      text: input.text,
      mediaUrls: input.mediaUrls,
      documentUrl: input.documentUrl,
      videoUrl: input.videoUrl,
      hashtags,
      mentions,
      visibility: input.visibility || 'public',
      status: 'published',
      allowComments: input.allowComments !== false,
      commentCount: 0,
      reactionCounts: { like: 0, insightful: 0, celebrate: 0 },
      repostOfPostId: input.repostOfPostId,
      repostType: input.repostOfPostId ? (input.repostComment ? 'quote' : 'instant') : undefined,
      repostComment: input.repostComment,
      repostCount: 0,
      originalPost,
      poll,
      actionCta: input.actionCta,
      createdAt: currentIso,
    };

    const saved = await this.postRepo.add(post);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'post.published',
      version: '1.0.0',
      tenantId: post.tenantId || 'global',
      occurredAt: currentIso,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        postId: post.id,
        authorType: post.authorType,
        authorId: post.authorId,
        postType: post.type,
        visibility: post.visibility,
      },
    });

    return saved;
  }

  async editPost(actor: ActorInfo, postId: string, input: EditPostInput): Promise<PostProps> {
    const post = await this.postRepo.findById(postId);
    if (!post || post.status === 'deleted') {
      throw new Error('Post not found');
    }
    if (post.authorType !== actor.type || post.authorId !== actor.id) {
      throw new Error('You do not have permission to edit this post');
    }

    const currentTime = this.now();
    const createdAt = new Date(post.createdAt);
    const diffHours = (currentTime.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    if (diffHours > 24) {
      throw new Error('Posts can only be edited within 24 hours of publishing');
    }

    if (input.text) {
      assertNoContactInfo(input.text, 'Post');
    }

    const update: Partial<PostProps> = {
      editedAt: currentTime.toISOString(),
    };
    if (input.text !== undefined) update.text = input.text;
    if (input.visibility !== undefined) update.visibility = input.visibility;
    if (input.allowComments !== undefined) update.allowComments = input.allowComments;

    const updated = await this.postRepo.updatePost(postId, update);
    if (!updated) throw new Error('Failed to update post');

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'post.updated',
      version: '1.0.0',
      tenantId: post.tenantId || 'global',
      occurredAt: currentTime.toISOString(),
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        postId: post.id,
        authorId: post.authorId,
        editedAt: update.editedAt,
      },
    });

    return updated;
  }

  async deletePost(actor: ActorInfo, postId: string): Promise<void> {
    const post = await this.postRepo.findById(postId);
    if (!post || post.status === 'deleted') {
      return;
    }
    if (post.authorType !== actor.type || post.authorId !== actor.id) {
      throw new Error('You do not have permission to delete this post');
    }

    const currentTime = this.now().toISOString();
    await this.postRepo.updatePost(postId, { status: 'deleted' });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'post.deleted',
      version: '1.0.0',
      tenantId: post.tenantId || 'global',
      occurredAt: currentTime,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        postId: post.id,
        authorId: post.authorId,
        deletedAt: currentTime,
      },
    });
  }

  async getPost(postId: string, viewerMemberId?: string): Promise<(PostProps & { userReaction?: ReactionKind }) | null> {
    const post = await this.postRepo.findById(postId);
    if (!post || post.status === 'deleted') return null;

    let userReaction: ReactionKind | undefined;
    if (viewerMemberId) {
      const reaction = await this.reactionRepo.findUserReaction(postId, viewerMemberId);
      if (reaction) userReaction = reaction;
    }

    return { ...post, userReaction };
  }

  async addComment(actor: ActorInfo, postId: string, text: string): Promise<CommentProps> {
    const post = await this.postRepo.findById(postId);
    if (!post || post.status === 'deleted') throw new Error('Post not found');
    if (!post.allowComments) throw new Error('Comments are disabled for this post');

    if (text.length > 1250) {
      throw new Error('Comments must be under 1,250 characters');
    }
    assertNoContactInfo(text, 'Comment');

    const comment: CommentProps = {
      id: ulid(),
      postId,
      authorType: actor.type,
      authorId: actor.id,
      authorName: actor.name || (actor.type === 'company' ? 'Company' : 'Member'),
      authorHandle: actor.handle || actor.id,
      authorAvatarUrl: actor.avatarUrl,
      isVerifiedAuthor: false,
      text,
      createdAt: this.now().toISOString(),
    };

    const saved = await this.commentRepo.add(comment);
    await this.postRepo.incrementCommentCount(postId, 1);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'comment.created',
      version: '1.0.0',
      tenantId: post.tenantId || 'global',
      occurredAt: comment.createdAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        commentId: comment.id,
        postId: comment.postId,
        authorType: comment.authorType,
        authorId: comment.authorId,
      },
    });

    return saved;
  }

  async deleteComment(actor: ActorInfo, commentId: string): Promise<void> {
    const comment = await this.commentRepo.findById(commentId);
    if (!comment) return;

    const post = await this.postRepo.findById(comment.postId);
    const isCommentAuthor = comment.authorType === actor.type && comment.authorId === actor.id;
    const isPostAuthor = post && post.authorType === actor.type && post.authorId === actor.id;

    if (!isCommentAuthor && !isPostAuthor) {
      throw new Error('You do not have permission to delete this comment');
    }

    await this.commentRepo.deleteById(commentId);
    if (post) {
      await this.postRepo.incrementCommentCount(post.id, -1);
    }
  }

  async listComments(postId: string, limit = 50, cursor?: string): Promise<CommentProps[]> {
    return this.commentRepo.listByPost(postId, limit, cursor);
  }

  async setReaction(actor: ActorInfo, postId: string, kind: ReactionKind): Promise<void> {
    const post = await this.postRepo.findById(postId);
    if (!post || post.status === 'deleted') throw new Error('Post not found');

    const reaction: ReactionProps = {
      id: ulid(),
      postId,
      memberId: actor.id,
      kind,
      createdAt: this.now().toISOString(),
    };

    const { oldKind } = await this.reactionRepo.setReaction(reaction);
    await this.postRepo.updateReactionCounts(postId, oldKind, kind);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'reaction.created',
      version: '1.0.0',
      tenantId: post.tenantId || 'global',
      occurredAt: reaction.createdAt,
      correlationId: ulid(),
      aggregateVersion: 1,
      payload: {
        postId,
        memberId: actor.id,
        kind,
      },
    });
  }

  async removeReaction(actor: ActorInfo, postId: string): Promise<void> {
    const { oldKind } = await this.reactionRepo.removeReaction(postId, actor.id);
    if (oldKind) {
      await this.postRepo.updateReactionCounts(postId, oldKind, null);
    }
  }

  async onBusinessEvent(event: { type: string; tenantId: string; occurredAt: string; payload: Record<string, unknown> }): Promise<void> {
    let draft: PostDraftProps | null = null;
    if (event.type === 'catalogue_item.added') {
      const name = String(event.payload.name || 'a new product');
      draft = {
        id: ulid(),
        authorType: 'company',
        authorId: event.tenantId,
        tenantId: event.tenantId,
        triggerType: 'catalogue_added',
        title: `Share new product: ${name}`,
        suggestedType: 'product',
        suggestedText: `We have added ${name} to our catalogue! Explore specifications and bulk supply availability.`,
        entityId: String(event.payload.itemId || ''),
        createdAt: event.occurredAt,
      };
    } else if (event.type === 'portfolio_project.added') {
      const title = String(event.payload.title || 'a new project');
      draft = {
        id: ulid(),
        authorType: 'company',
        authorId: event.tenantId,
        tenantId: event.tenantId,
        triggerType: 'portfolio_added',
        title: `Share completed project: ${title}`,
        suggestedType: 'project',
        suggestedText: `Proud to showcase our latest work: ${title}. Built to precision by our team.`,
        entityId: String(event.payload.projectId || ''),
        createdAt: event.occurredAt,
      };
    } else if (event.type === 'seat.claimed') {
      const personName = String(event.payload.name || 'A team member');
      draft = {
        id: ulid(),
        authorType: 'company',
        authorId: event.tenantId,
        tenantId: event.tenantId,
        triggerType: 'seat_claimed',
        title: `Welcome ${personName} to the team`,
        suggestedType: 'update',
        suggestedText: `Welcome ${personName} to our growing team! Connect and collaborate with them on OneBridge.`,
        entityId: String(event.payload.seatId || ''),
        createdAt: event.occurredAt,
      };
    } else if (event.type === 'kyb.status_changed' && event.payload.status === 'verified') {
      draft = {
        id: ulid(),
        authorType: 'company',
        authorId: event.tenantId,
        tenantId: event.tenantId,
        triggerType: 'kyb_verified',
        title: 'Announce KYB Verification Badge',
        suggestedType: 'certificate',
        suggestedText: `We are proud to announce our business is now fully KYB-verified on OneBridge Grid! Verified partners can transact with complete confidence.`,
        createdAt: event.occurredAt,
      };
    }

    if (draft) {
      await this.draftRepo.add(draft);
    }
  }

  async listDrafts(actor: ActorInfo): Promise<PostDraftProps[]> {
    return this.draftRepo.listByAuthor(actor.type, actor.id);
  }

  async votePoll(actor: ActorInfo, postId: string, optionId: string): Promise<PostProps> {
    const updated = await this.postRepo.votePoll(postId, actor.id, optionId, this.now());
    if (!updated) {
      throw new Error('Failed to record vote');
    }
    if (updated.poll?.voters) {
      updated.poll.userVotedOptionId = updated.poll.voters[actor.id];
    }
    return updated;
  }

  async repost(actor: ActorInfo, postId: string, comment?: string, plan: Plan = 'starter'): Promise<PostProps> {
    const orig = await this.postRepo.findById(postId);
    if (!orig || orig.status === 'deleted') {
      throw new Error('Original post not found');
    }
    return this.createPost(
      actor,
      {
        type: 'update',
        text: comment?.trim() || `Reposted: ${orig.authorName}`,
        repostOfPostId: postId,
        repostComment: comment?.trim() || undefined,
        visibility: 'public',
      },
      plan
    );
  }
}
