import { describe, it, expect, vi } from 'vitest';
import { RequestAuthenticator } from '@onebridge/shared';
import { PostController } from '../src/presentation/post.controller.js';
import type { ReactionKind } from '../src/domain/post.js';

const authenticator = new RequestAuthenticator({
  jwtSecret: 'unit-test-jwt-secret-at-least-32-characters',
  roleLookup: { getRole: async () => null },
  trustTestHeaders: true,
});
const setReaction = vi.fn();
const listComments = vi.fn(async () => []);
type Deps = ConstructorParameters<typeof PostController>;
const controller = new PostController({ setReaction, listComments } as unknown as Deps[0], {} as unknown as Deps[1], authenticator);
const signedIn = { headers: { 'x-user-id': 'person_1' } };

describe('post reactions and comments', () => {
  it('accepts only the three reaction kinds', async () => {
    await expect(controller.setReaction(signedIn, 'post_1', { kind: '<script>' as unknown as ReactionKind })).rejects.toMatchObject({ status: 400 });
    expect(setReaction).not.toHaveBeenCalled();
    await expect(controller.setReaction(signedIn, 'post_1', { kind: 'celebrate' })).resolves.toEqual({ success: true });
  });

  it('shows comments only to a signed-in person', async () => {
    await expect(controller.listComments({ headers: {} }, 'post_1')).rejects.toMatchObject({ status: 401 });
    expect(listComments).not.toHaveBeenCalled();
    await expect(controller.listComments(signedIn, 'post_1')).resolves.toEqual({ items: [], nextCursor: undefined });
  });
});
