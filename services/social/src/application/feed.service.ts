import { PostProps } from '../domain/post.js';
import { MongoPostRepository } from '../infrastructure/post-repositories.js';
import { MongoFollowRepository } from '../infrastructure/repositories.js';

export interface FeedActor {
  type: 'member' | 'company';
  id: string;
}

export interface FeedPage {
  items: PostProps[];
  nextCursor?: string;
}

export class FeedService {
  constructor(
    private readonly postRepo: MongoPostRepository,
    private readonly followRepo: MongoFollowRepository
  ) {}

  async getFeed(actor: FeedActor, cursor?: string, limit = 20, tab = 'for_you'): Promise<FeedPage> {
    // 1. Fetch followed IDs
    const follows = await this.followRepo.listFollowing(actor.type, actor.id, 500);
    const followedTargetIds = follows.map((f) => f.targetId);

    if (tab && tab !== 'for_you') {
      const tabPosts = await this.postRepo.listPostsByTab(tab, followedTargetIds, limit, cursor);
      const processed = await Promise.all(
        tabPosts.map(async (p) => {
          const item = { ...p };
          if (item.poll?.voters && item.poll.voters[actor.id]) {
            item.poll.userVotedOptionId = item.poll.voters[actor.id];
          }
          if (item.repostOfPostId && !item.originalPost) {
            const orig = await this.postRepo.findById(item.repostOfPostId);
            if (orig) item.originalPost = orig;
          }
          return item;
        })
      );
      const nextCursor = processed.length > 0 ? processed[processed.length - 1].createdAt : undefined;
      return { items: processed, nextCursor };
    }

    let followedPosts: PostProps[] = [];
    if (followedTargetIds.length > 0) {
      followedPosts = await this.postRepo.listRecentPosts(followedTargetIds, limit * 2, cursor);
    }

    // Rank followed posts:
    // small boost for verified authors and engagement (reactions + comments)
    const scoredPosts = followedPosts.map((p) => {
      let score = new Date(p.createdAt).getTime();
      if (p.isVerifiedAuthor) score += 3600000; // 1-hour time boost
      const engagement =
        (p.reactionCounts?.like || 0) +
        (p.reactionCounts?.insightful || 0) +
        (p.reactionCounts?.celebrate || 0) +
        (p.commentCount || 0);
      score += Math.min(engagement, 20) * 600000; // up to 3.3 hours boost
      return { post: p, score };
    });

    scoredPosts.sort((a, b) => b.score - a.score);
    const sortedFollowed = scoredPosts.map((sp) => sp.post);

    // 2. Enforce constraint: at most 2 consecutive posts from the same author
    const cappedItems: PostProps[] = [];
    const deferred: PostProps[] = [];

    for (const post of sortedFollowed) {
      const len = cappedItems.length;
      if (
        len >= 2 &&
        cappedItems[len - 1].authorId === post.authorId &&
        cappedItems[len - 2].authorId === post.authorId
      ) {
        // Third consecutive post from same author! Defer it
        deferred.push(post);
      } else {
        cappedItems.push(post);
        // Try to re-inject a deferred post from another author if possible
        const eligibleIdx = deferred.findIndex((d) => d.authorId !== post.authorId);
        if (eligibleIdx !== -1) {
          cappedItems.push(deferred.splice(eligibleIdx, 1)[0]);
        }
      }
    }

    // 3. If under limit, inject suggested posts (labelled "Suggested")
    const finalItems = [...cappedItems];
    if (finalItems.length < limit) {
      const suggested = await this.postRepo.listSuggestedPosts(limit);
      const existingIds = new Set(finalItems.map((p) => p.id));
      for (const sp of suggested) {
        if (!existingIds.has(sp.id) && sp.authorId !== actor.id) {
          finalItems.push({ ...sp, label: 'Suggested' });
          if (finalItems.length >= limit) break;
        }
      }
    }

    // Final author capping check
    const clampedItems: PostProps[] = [];
    for (const post of finalItems) {
      const len = clampedItems.length;
      if (
        len >= 2 &&
        clampedItems[len - 1].authorId === post.authorId &&
        clampedItems[len - 2].authorId === post.authorId
      ) {
        continue;
      }
      clampedItems.push(post);
      if (clampedItems.length >= limit) break;
    }

    const processed = await Promise.all(
      clampedItems.map(async (p) => {
        const item = { ...p };
        if (item.poll?.voters && item.poll.voters[actor.id]) {
          item.poll.userVotedOptionId = item.poll.voters[actor.id];
        }
        if (item.repostOfPostId && !item.originalPost) {
          const orig = await this.postRepo.findById(item.repostOfPostId);
          if (orig) item.originalPost = orig;
        }
        return item;
      })
    );

    const nextCursor = processed.length > 0 ? processed[processed.length - 1].createdAt : undefined;
    return {
      items: processed,
      nextCursor,
    };
  }
}
