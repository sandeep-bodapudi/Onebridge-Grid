// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { ThemeProvider, useTheme, type ThemeChoice } from '@onebridge/ui-kit';
import { ComponentGallery } from './ComponentGallery';

expect.extend(toHaveNoViolations);

beforeEach(() => {
  window.localStorage.clear();
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});

function Force({ choice }: { choice: ThemeChoice }) {
  const { setChoice } = useTheme();
  React.useEffect(() => setChoice(choice), [choice, setChoice]);
  return null;
}

describe('Component gallery', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`shows every component with no accessibility violations in the ${theme} look`, async () => {
      const { container } = render(
        <ThemeProvider>
          <Force choice={theme} />
          <ComponentGallery />
        </ThemeProvider>
      );
      expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
      for (const name of ['Buttons', 'Form fields', 'Status chips', 'Table']) {
        expect(screen.getByRole('group', { name })).toBeTruthy();
      }
      const results = await axe(container);
      // @ts-expect-error - axe matcher is added with expect.extend above
      expect(results).toHaveNoViolations();
    });
  }
});
