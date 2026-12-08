import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  BadRequestException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator } from '@onebridge/shared';
import { ActorInfo, PostService, CreatePostInput, EditPostInput } from '../application/post.service.js';
import { FeedService } from '../application/feed.service.js';
import { REQUEST_AUTHENTICATOR } from './follow.controller.js';
import { PostProps, ReactionKind } from '../domain/post.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: RequestLike, name: string) => {
  const v = req.headers[name];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};

@Controller()
export class PostController {
  constructor(
    private readonly postService: PostService,
    private readonly feedService: FeedService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async authenticate(req: RequestLike, tenantId?: string) {
    const headers = { ...req.headers };
    delete headers['x-tenant-id'];
    if (tenantId) headers['x-tenant-id'] = tenantId;
    try {
      const caller = await this.authenticator.authenticate(headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }
      return caller;
    } catch (err) {
      if (err instanceof AuthenticationError) {
        throw new UnauthorizedException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Unauthorized',
          status: 401,
          detail: 'Sign in to continue.',
        });
      }
      throw err;
    }
  }

  private async actor(req: RequestLike): Promise<ActorInfo> {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);
    if (!company) {
      return { type: 'member', id: caller.personId };
    }
    if (caller.role !== 'owner' && caller.role !== 'admin') {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Only the company owner or an admin can act for the company.',
      });
    }
    return { type: 'company', id: company };
  }

  private async optionalActor(req: RequestLike): Promise<ActorInfo | null> {
    return this.actor(req).catch((err) => {
      if (err instanceof UnauthorizedException) return null;
      throw err;
    });
  }

  @Post('posts')
  async createPost(@Req() req: RequestLike, @Body() body: CreatePostInput): Promise<PostProps> {
    const act = await this.actor(req);
    return this.postService.createPost(act, body);
  }

  @Get('posts/:id')
  async getPost(@Req() req: RequestLike, @Param('id') id: string): Promise<PostProps> {
    const act = await this.optionalActor(req);
    const post = await this.postService.getPost(id, act?.type === 'member' ? act.id : undefined);
    if (!post) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Post not found',
      });
    }
    return post;
  }

  @Patch('posts/:id')
  async editPost(@Req() req: RequestLike, @Param('id') id: string, @Body() body: EditPostInput): Promise<PostProps> {
    const act = await this.actor(req);
    return this.postService.editPost(act, id, body);
  }

  @Delete('posts/:id')
  async deletePost(@Req() req: RequestLike, @Param('id') id: string): Promise<void> {
    const act = await this.actor(req);
    return this.postService.deletePost(act, id);
  }

  @Get('feed')
  async getFeed(
    @Req() req: RequestLike,
    @Query('cursor') cursor?: string,
    @Query('limit') limitStr?: string,
    @Query('tab') tab?: string
  ) {
    const act = await this.actor(req);
    const limit = limitStr ? parseInt(limitStr, 10) : 20;
    return this.feedService.getFeed(act, cursor, limit, tab);
  }

  @Post('posts/:id/reactions')
  async setReaction(@Req() req: RequestLike, @Param('id') id: string, @Body() body: { kind: ReactionKind }) {
    const act = await this.actor(req);
    if (!['like', 'insightful', 'celebrate'].includes(body?.kind)) {
      throw new BadRequestException('Reaction must be like, insightful or celebrate.');
    }
    await this.postService.setReaction(act, id, body.kind);
    return { success: true };
  }

  @Delete('posts/:id/reactions')
  async removeReaction(@Req() req: RequestLike, @Param('id') id: string) {
    const act = await this.actor(req);
    await this.postService.removeReaction(act, id);
    return { success: true };
  }

  @Get('posts/:id/comments')
  async listComments(@Req() req: RequestLike, @Param('id') id: string, @Query('cursor') cursor?: string, @Query('limit') limitStr?: string) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    await this.authenticate(req);
    const items = await this.postService.listComments(id, limit, cursor);
    return { items, nextCursor: items.length > 0 ? items[items.length - 1].createdAt : undefined };
  }

  @Post('posts/:id/comments')
  async addComment(@Req() req: RequestLike, @Param('id') id: string, @Body() body: { text: string }) {
    const act = await this.actor(req);
    return this.postService.addComment(act, id, body.text);
  }

  @Delete('comments/:id')
  async deleteComment(@Req() req: RequestLike, @Param('id') id: string) {
    const act = await this.actor(req);
    await this.postService.deleteComment(act, id);
    return { success: true };
  }

  @Post('posts/:id/reshares')
  async resharePost(@Req() req: RequestLike, @Param('id') id: string, @Body() body: { comment?: string }) {
    const act = await this.actor(req);
    const original = await this.postService.getPost(id);
    if (!original) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Original post not found',
      });
    }
    const text = body.comment ? `${body.comment}\n\nReshared: ${original.text}` : `Reshared: ${original.text}`;
    return this.postService.createPost(act, {
      type: 'update',
      text,
      visibility: 'public',
      repostOfPostId: id,
      repostComment: body.comment,
    });
  }

  @Post('posts/:id/repost')
  async repost(@Req() req: RequestLike, @Param('id') id: string, @Body() body: { comment?: string }) {
    const act = await this.actor(req);
    return this.postService.repost(act, id, body?.comment);
  }

  @Post('posts/:id/poll/vote')
  async votePoll(@Req() req: RequestLike, @Param('id') id: string, @Body() body: { optionId: string }) {
    const act = await this.actor(req);
    return this.postService.votePoll(act, id, body.optionId);
  }

  @Get('me/post-drafts')
  async listDrafts(@Req() req: RequestLike) {
    const act = await this.actor(req);
    return this.postService.listDrafts(act);
  }
}
