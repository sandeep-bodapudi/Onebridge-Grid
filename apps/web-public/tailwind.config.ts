import type { Config } from 'tailwindcss';
import uiKitConfig from '../../packages/ui-kit/tailwind.config';

// Design tokens (colours, radii, spacing, fonts) come from packages/ui-kit.
// Dark follows the visitor's device (the theme script in the layout sets the
// `dark` class before the page paints), like the web app's Device choice.
const config: Config = {
  ...uiKitConfig,
  darkMode: ['variant', '&:is(.dark *):not(.light *)'],
  content: ['./app/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
};

export default config;
