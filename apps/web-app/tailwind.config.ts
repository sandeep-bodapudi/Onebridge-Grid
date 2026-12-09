import type { Config } from 'tailwindcss';
import uiKitConfig from '../../packages/ui-kit/tailwind.config';

// Design tokens (colours, radii, spacing, fonts) come from packages/ui-kit.
// Light by default (D-UI-LIGHT-FIRST). The theme provider puts the `dark` class on
// the root when the person chose Dark, or chose Device and the device is dark.
const config: Config = {
  ...uiKitConfig,
  // Dark styles apply under `.dark` except inside a `.light` island (the visitor card preview).
  darkMode: ['variant', '&:is(.dark *):not(.light *)'],
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
};

export default config;
