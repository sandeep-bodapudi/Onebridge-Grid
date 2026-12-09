// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import ComponentGalleryPage from '../../app/dev/components/page';

afterEach(() => vi.unstubAllEnvs());

describe('Component gallery page', () => {
  it('is not found in a production build', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => ComponentGalleryPage()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });

  it('shows the gallery while developing', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(() => ComponentGalleryPage()).not.toThrow();
  });
});
