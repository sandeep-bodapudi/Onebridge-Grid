import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { PostProps, CommentProps, ReactionProps, PostDraftProps, ReactionKind } from '../domain/post.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoPostRepository extends GlobalRepository<PostProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'posts');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ authorType: 1, authorId: 1, createdAt: -1 }),
      this.collection.createIndex({ status: 1, createdAt: -1 }),
      this.collection.createIndex({ visibility: 1, createdAt: -1 }),
    ]);
  }

  async add(post: PostProps): Promise<PostProps> {
    await this.collection.insertOne(post as unknown as OptionalUnlessRequiredId<PostProps>);
    return post;
  }

  async findById(id: string): Promise<PostProps | null> {
    const doc = await this.findOne({ id } as Filter<PostProps>);
    return strip(doc);
  }

  async updatePost(id: string, update: Partial<PostProps>): Promise<PostProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<PostProps>,
      { $set: update } as UpdateFilter<PostProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async incrementCommentCount(id: string, delta: number): Promise<void> {
    await this.collection.updateOne(
      { id } as Filter<PostProps>,
      { $inc: { commentCount: delta } } as unknown as UpdateFilter<PostProps>
    );
  }

  async incrementRepostCount(id: string, delta: number): Promise<void> {
    await this.collection.updateOne(
      { id } as Filter<PostProps>,
      { $inc: { repostCount: delta } } as unknown as UpdateFilter<PostProps>
    );
  }

  async votePoll(postId: string, memberId: string, optionId: string, now: Date = new Date()): Promise<PostProps | null> {
    const post = await this.findById(postId);
    if (!post || !post.poll) {
      throw new Error('Poll not found');
    }
    if (post.poll.closesAt && now > new Date(post.poll.closesAt)) {
      throw new Error('Poll has closed');
    }
    const voters = post.poll.voters || {};
    if (voters[memberId]) {
      throw new Error('Already voted in this poll');
    }

    const optIndex = post.poll.options.findIndex((o) => o.id === optionId);
    if (optIndex === -1) {
      throw new Error('Invalid poll option');
    }

    const incKey = `poll.options.${optIndex}.votes`;
    const voterKey = `poll.voters.${memberId}`;

    const res = await this.collection.findOneAndUpdate(
      { id: postId } as Filter<PostProps>,
      {
        $inc: { [incKey]: 1, 'poll.totalVotes': 1 },
        $set: { [voterKey]: optionId },
      } as unknown as UpdateFilter<PostProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async updateReactionCounts(id: string, oldKind: ReactionKind | null, newKind: ReactionKind | null): Promise<void> {
    const inc: Record<string, number> = {};
    if (oldKind) inc[`reactionCounts.${oldKind}`] = -1;
    if (newKind) inc[`reactionCounts.${newKind}`] = 1;
    if (Object.keys(inc).length > 0) {
      await this.collection.updateOne(
        { id } as Filter<PostProps>,
        { $inc: inc } as unknown as UpdateFilter<PostProps>
      );
    }
  }

  async countAuthorPostsSince(authorType: string, authorId: string, sinceIso: string): Promise<number> {
    return this.collection.countDocuments({
      authorType,
      authorId,
      createdAt: { $gte: sinceIso },
      status: { $ne: 'deleted' },
    } as Filter<PostProps>);
  }

  async listByAuthor(authorType: string, authorId: string, limit = 20, cursor?: string): Promise<PostProps[]> {
    const filter: Record<string, unknown> = {
      authorType,
      authorId,
      status: 'published',
    };
    if (cursor) {
      filter.createdAt = { $lt: cursor };
    }
    const docs = await this.collection
      .find(filter as Filter<PostProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<PostProps>(d)!).filter(Boolean);
  }

  async listRecentPosts(authorIds: string[], limit = 50, cursor?: string): Promise<PostProps[]> {
    const filter: Record<string, unknown> = {
      authorId: { $in: authorIds },
      status: 'published',
    };
    if (cursor) {
      filter.createdAt = { $lt: cursor };
    }
    const docs = await this.collection
      .find(filter as Filter<PostProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<PostProps>(d)!).filter(Boolean);
  }

  async listSuggestedPosts(limit = 10): Promise<PostProps[]> {
    const docs = await this.collection
      .find({ status: 'published', visibility: 'public' } as Filter<PostProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<PostProps>(d)!).filter(Boolean);
  }

  async listPostsByTab(
    tab: 'for_you' | 'following' | 'opportunities' | 'hubs' | string,
    followedAuthorIds: string[],
    limit = 20,
    cursor?: string
  ): Promise<PostProps[]> {
    const filter: Record<string, unknown> = {
      status: 'published',
    };
    if (cursor) {
      filter.createdAt = { $lt: cursor };
    }

    if (tab === 'following') {
      if (followedAuthorIds.length === 0) return [];
      filter.authorId = { $in: followedAuthorIds };
    } else if (tab === 'opportunities') {
      filter.type = { $in: ['hiring', 'product'] };
      filter.visibility = 'public';
    } else {
      filter.visibility = 'public';
    }

    const docs = await this.collection
      .find(filter as Filter<PostProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<PostProps>(d)!).filter(Boolean);
  }
}

export class MongoCommentRepository extends GlobalRepository<CommentProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'post_comments');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ postId: 1, createdAt: 1 }),
    ]);
  }

  async add(comment: CommentProps): Promise<CommentProps> {
    await this.collection.insertOne(comment as unknown as OptionalUnlessRequiredId<CommentProps>);
    return comment;
  }

  async findById(id: string): Promise<CommentProps | null> {
    const doc = await this.findOne({ id } as Filter<CommentProps>);
    return strip(doc);
  }

  async listByPost(postId: string, limit = 50, cursor?: string): Promise<CommentProps[]> {
    const filter: Record<string, unknown> = { postId };
    if (cursor) {
      filter.createdAt = { $gt: cursor };
    }
    const docs = await this.collection
      .find(filter as Filter<CommentProps>)
      .sort({ createdAt: 1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<CommentProps>(d)!).filter(Boolean);
  }

  async deleteById(id: string): Promise<boolean> {
    const res = await this.deleteOne({ id } as Filter<CommentProps>);
    return res.deletedCount === 1;
  }
}

export class MongoReactionRepository extends GlobalRepository<ReactionProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'post_reactions');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ postId: 1, memberId: 1 }, { unique: true }),
    ]);
  }

  async setReaction(reaction: ReactionProps): Promise<{ oldKind: ReactionKind | null }> {
    const existing = await this.findOne({ postId: reaction.postId, memberId: reaction.memberId } as Filter<ReactionProps>);
    const oldKind = existing ? existing.kind : null;
    await this.collection.updateOne(
      { postId: reaction.postId, memberId: reaction.memberId } as Filter<ReactionProps>,
      { $set: reaction },
      { upsert: true }
    );
    return { oldKind };
  }

  async removeReaction(postId: string, memberId: string): Promise<{ oldKind: ReactionKind | null }> {
    const existing = await this.findOne({ postId, memberId } as Filter<ReactionProps>);
    if (!existing) return { oldKind: null };
    await this.deleteOne({ postId, memberId } as Filter<ReactionProps>);
    return { oldKind: existing.kind };
  }

  async findUserReaction(postId: string, memberId: string): Promise<ReactionKind | null> {
    const doc = await this.findOne({ postId, memberId } as Filter<ReactionProps>);
    return doc ? doc.kind : null;
  }
}

export class MongoPostDraftRepository extends GlobalRepository<PostDraftProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'post_drafts');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ authorType: 1, authorId: 1, createdAt: -1 }),
    ]);
  }

  async add(draft: PostDraftProps): Promise<PostDraftProps> {
    await this.collection.insertOne(draft as unknown as OptionalUnlessRequiredId<PostDraftProps>);
    return draft;
  }

  async listByAuthor(authorType: string, authorId: string): Promise<PostDraftProps[]> {
    const docs = await this.collection
      .find({ authorType, authorId } as Filter<PostDraftProps>)
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map((d) => strip<PostDraftProps>(d)!).filter(Boolean);
  }

  async deleteById(id: string): Promise<boolean> {
    const res = await this.deleteOne({ id } as Filter<PostDraftProps>);
    return res.deletedCount === 1;
  }
}
