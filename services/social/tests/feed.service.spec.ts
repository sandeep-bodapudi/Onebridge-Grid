import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import {
  FeedService,
  MongoPostRepository,
  MongoFollowRepository,
} from '../src/index.js';

describe('FeedService (N05 Feed Ranking)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let postRepo: MongoPostRepository;
  let followRepo: MongoFollowRepository;
  let feedService: FeedService;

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
    await Promise.all(['posts', 'follows'].map((c) => db.collection(c).deleteMany({})));
    postRepo = new MongoPostRepository(handle);
    await postRepo.createIndexes();
    followRepo = new MongoFollowRepository(handle);
    await followRepo.createIndexes();

    feedService = new FeedService(postRepo, followRepo);
  });

  const viewer = { type: 'member' as const, id: 'person_reader' };

  it('should enforce at most 2 consecutive posts from the same author', async () => {
    // Follow Author A and Author B
    await followRepo.add({
      id: 'f1',
      followerType: 'member',
      followerId: viewer.id,
      targetType: 'company',
      targetId: 'author_a',
      createdAt: '2026-11-01T08:00:00.000Z',
    });
    await followRepo.add({
      id: 'f2',
      followerType: 'member',
      followerId: viewer.id,
      targetType: 'company',
      targetId: 'author_b',
      createdAt: '2026-11-01T08:00:00.000Z',
    });

    // Author A posted 5 times in a row, Author B posted 2 times
    const baseDate = new Date('2026-11-01T10:00:00.000Z');
    for (let i = 0; i < 5; i++) {
      await postRepo.add({
        id: `post_a_${i}`,
        authorType: 'company',
        authorId: 'author_a',
        authorName: 'Author A',
        authorHandle: 'author-a',
        isVerifiedAuthor: false,
        type: 'update',
        text: `Author A post #${i}`,
        visibility: 'public',
        status: 'published',
        allowComments: true,
        commentCount: 0,
        reactionCounts: { like: 0, insightful: 0, celebrate: 0 },
        createdAt: new Date(baseDate.getTime() + i * 1000).toISOString(),
      });
    }

    for (let i = 0; i < 2; i++) {
      await postRepo.add({
        id: `post_b_${i}`,
        authorType: 'company',
        authorId: 'author_b',
        authorName: 'Author B',
        authorHandle: 'author-b',
        isVerifiedAuthor: false,
        type: 'update',
        text: `Author B post #${i}`,
        visibility: 'public',
        status: 'published',
        allowComments: true,
        commentCount: 0,
        reactionCounts: { like: 0, insightful: 0, celebrate: 0 },
        createdAt: new Date(baseDate.getTime() + 10000 + i * 1000).toISOString(),
      });
    }

    const feed = await feedService.getFeed(viewer);
    expect(feed.items.length).toBeGreaterThanOrEqual(4);

    // Verify invariant: never 3 consecutive posts from same author
    for (let i = 2; i < feed.items.length; i++) {
      const prev2 = [feed.items[i - 2].authorId, feed.items[i - 1].authorId, feed.items[i].authorId];
      const allThreeSame = prev2[0] === prev2[1] && prev2[1] === prev2[2];
      expect(allThreeSame, `Violation at index ${i} with author ${prev2[0]}`).toBe(false);
    }
  });

  it('should inject suggested posts labelled "Suggested" when following inventory is thin', async () => {
    // Viewer follows nobody
    // Add public post by unrelated author
    await postRepo.add({
      id: 'post_suggested_1',
      authorType: 'company',
      authorId: 'author_suggested',
      authorName: 'Suggested Inc',
      authorHandle: 'suggested-inc',
      isVerifiedAuthor: true,
      type: 'update',
      text: 'Explore manufacturing opportunities in Pune!',
      visibility: 'public',
      status: 'published',
      allowComments: true,
      commentCount: 5,
      reactionCounts: { like: 10, insightful: 2, celebrate: 3 },
      createdAt: '2026-11-01T09:00:00.000Z',
    });

    const feed = await feedService.getFeed(viewer);
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0].label).toBe('Suggested');
  });
});
