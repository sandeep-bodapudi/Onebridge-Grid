import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import {
  PostService,
  MongoPostRepository,
  MongoCommentRepository,
  MongoReactionRepository,
  MongoPostDraftRepository,
} from '../src/index.js';

describe('PostService (N05)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let postRepo: MongoPostRepository;
  let commentRepo: MongoCommentRepository;
  let reactionRepo: MongoReactionRepository;
  let draftRepo: MongoPostDraftRepository;
  let bus: FakeEventBus;
  let service: PostService;
  let clock: Date;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await Promise.all(['posts', 'post_comments', 'post_reactions', 'post_drafts'].map((c) => db.collection(c).deleteMany({})));
    postRepo = new MongoPostRepository(handle);
    await postRepo.createIndexes();
    commentRepo = new MongoCommentRepository(handle);
    await commentRepo.createIndexes();
    reactionRepo = new MongoReactionRepository(handle);
    await reactionRepo.createIndexes();
    draftRepo = new MongoPostDraftRepository(handle);
    await draftRepo.createIndexes();

    bus = new FakeEventBus();
    clock = new Date('2026-11-01T10:00:00.000Z');

    service = new PostService(
      postRepo,
      commentRepo,
      reactionRepo,
      draftRepo,
      bus,
      () => clock
    );
  });

  const memberActor = { type: 'member' as const, id: 'person_101', name: 'Aarav Sharma', handle: 'aarav' };
  const companyActor = { type: 'company' as const, id: 'org_acme', name: 'Acme Steel Ltd', handle: 'acme-steel' };

  it('should block post creation if text contains contact details (D-CONTACT)', async () => {
    const postPayload = {
      type: 'update' as const,
      text: 'Looking for industrial crane suppliers in Pune. Contact me on 9849012345 directly.',
      visibility: 'public' as const,
    };
    await expect(
      service.createPost(companyActor, postPayload)
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });

  it('should create a valid post and emit post.published', async () => {
    const postPayload = {
      type: 'product' as const,
      text: 'Introducing our new range of galvanized steel pipes with ISO 9001 certification. Available for bulk supply across Maharashtra.',
      visibility: 'public' as const,
      hashtags: ['steel', 'manufacturing'],
    };
    const post = await service.createPost(companyActor, postPayload);
    expect(post.id).toBeDefined();
    expect(post.authorId).toBe('org_acme');
    expect(post.status).toBe('published');
    expect(post.hashtags).toEqual(['steel', 'manufacturing']);

    const publishedEvts = bus.calls.filter((c) => (c.args as unknown as { event?: { type: string } }).event?.type === 'post.published');
    expect(publishedEvts).toHaveLength(1);
  });

  it('should enforce monthly post limits for Free plan companies (2 posts/month)', async () => {
    const payload = {
      type: 'update' as const,
      text: 'First post of the month for free company.',
      visibility: 'public' as const,
    };
    await service.createPost(companyActor, payload, 'free');
    await service.createPost(companyActor, { ...payload, text: 'Second post of the month.' }, 'free');

    // Third post should be rejected
    await expect(
      service.createPost(companyActor, { ...payload, text: 'Third post over limit.' }, 'free')
    ).rejects.toThrowError(/Monthly post limit reached/);
  });

  it('should enforce 24-hour edit window on published posts', async () => {
    const post = await service.createPost(memberActor, {
      type: 'update' as const,
      text: 'Original post content.',
      visibility: 'public' as const,
    });

    // Advance clock 2 hours: edit succeeds
    clock = new Date('2026-11-01T12:00:00.000Z');
    const updated = await service.editPost(memberActor, post.id, { text: 'Updated post content.' });
    expect(updated.text).toBe('Updated post content.');
    expect(updated.editedAt).toBeDefined();

    // Advance clock 26 hours from creation: edit fails
    clock = new Date('2026-11-02T13:00:00.000Z');
    await expect(
      service.editPost(memberActor, post.id, { text: 'Too late to edit.' })
    ).rejects.toThrowError(/24 hours/);
  });

  it('should allow deletion and emit post.deleted', async () => {
    const post = await service.createPost(memberActor, {
      type: 'update' as const,
      text: 'Post to delete.',
      visibility: 'public' as const,
    });

    await service.deletePost(memberActor, post.id);
    const found = await postRepo.findById(post.id);
    expect(found?.status).toBe('deleted');

    const deletedEvts = bus.calls.filter((c) => (c.args as unknown as { event?: { type: string } }).event?.type === 'post.deleted');
    expect(deletedEvts).toHaveLength(1);
  });

  it('should manage comments with contact detection and author moderation', async () => {
    const post = await service.createPost(companyActor, {
      type: 'update' as const,
      text: 'Looking for vendor feedback on new catalog.',
      visibility: 'public' as const,
    });

    // Comment with phone number is blocked
    await expect(
      service.addComment(memberActor, post.id, 'Call us at 98490 12345 for pricing')
    ).rejects.toThrowError(/Use chat or request a call instead/);

    // Valid comment succeeds
    const comment = await service.addComment(memberActor, post.id, 'Great catalog updates, very clean specs!');
    expect(comment.id).toBeDefined();
    expect(comment.postId).toBe(post.id);

    // Post author can delete comment
    await service.deleteComment(companyActor, comment.id);
    const comments = await commentRepo.listByPost(post.id);
    expect(comments).toHaveLength(0);
  });

  it('should record reactions and prevent duplicate reactions per member', async () => {
    const post = await service.createPost(companyActor, {
      type: 'update' as const,
      text: 'Celebrating 10 years of business identity!',
      visibility: 'public' as const,
    });

    await service.setReaction(memberActor, post.id, 'celebrate');
    let summary = await service.getPost(post.id, memberActor.id);
    expect(summary?.reactionCounts.celebrate).toBe(1);
    expect(summary?.userReaction).toBe('celebrate');

    // Switch reaction to insightful
    await service.setReaction(memberActor, post.id, 'insightful');
    summary = await service.getPost(post.id, memberActor.id);
    expect(summary?.reactionCounts.celebrate).toBe(0);
    expect(summary?.reactionCounts.insightful).toBe(1);
    expect(summary?.userReaction).toBe('insightful');

    // Remove reaction
    await service.removeReaction(memberActor, post.id);
    summary = await service.getPost(post.id, memberActor.id);
    expect(summary?.reactionCounts.insightful).toBe(0);
    expect(summary?.userReaction).toBeUndefined();
  });

  it('should generate activity drafts on business events and never auto-publish', async () => {
    await service.onBusinessEvent({
      type: 'catalogue_item.added',
      tenantId: 'org_acme',
      occurredAt: '2026-11-01T10:00:00.000Z',
      payload: { itemId: 'item_1', name: 'High-Tensile Wire' },
    });

    const drafts = await service.listDrafts(companyActor);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].title).toContain('High-Tensile Wire');

    // Verify it is not in public posts
    const publicPosts = await postRepo.listByAuthor('company', 'org_acme');
    expect(publicPosts).toHaveLength(0);
  });

  it('should support interactive polls and atomic voting', async () => {
    const postWithPoll = await service.createPost(companyActor, {
      type: 'update',
      text: 'Which export corridor should we prioritize next year?',
      visibility: 'public',
      poll: {
        question: 'Which corridor?',
        options: ['GCC (Dubai/Riyadh)', 'Southeast Asia (Singapore/Jakarta)', 'Europe (Rotterdam)'],
        durationDays: 5,
      },
      actionCta: {
        type: 'enquire',
        label: 'Partner with Us',
      },
    });

    expect(postWithPoll.poll).toBeDefined();
    expect(postWithPoll.poll?.options).toHaveLength(3);
    expect(postWithPoll.actionCta?.type).toBe('enquire');

    // Member votes for option 1
    const votedPost = await service.votePoll(memberActor, postWithPoll.id, 'opt_1');
    expect(votedPost.poll?.totalVotes).toBe(1);
    expect(votedPost.poll?.options[0].votes).toBe(1);
    expect(votedPost.poll?.userVotedOptionId).toBe('opt_1');

    // Double voting by same member is rejected
    await expect(
      service.votePoll(memberActor, postWithPoll.id, 'opt_2')
    ).rejects.toThrowError(/Already voted in this poll/);
  });

  it('should support reposts and quote-posts with contact protection', async () => {
    const originalPost = await service.createPost(companyActor, {
      type: 'product',
      text: 'Announcing our high-grade industrial valves batch.',
      visibility: 'public',
    });

    // Valid quote post
    const quote = await service.repost(memberActor, originalPost.id, 'Vouched for these valves in our last plant upgrade.');
    expect(quote.repostOfPostId).toBe(originalPost.id);
    expect(quote.repostType).toBe('quote');

    // Original post repost count incremented
    const origUpdated = await postRepo.findById(originalPost.id);
    expect(origUpdated?.repostCount).toBe(1);

    // Quote post with phone number rejected
    await expect(
      service.repost(memberActor, originalPost.id, 'Call me on 9988776655 to buy them cheap!')
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });
});
