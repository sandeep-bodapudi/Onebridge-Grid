import type { Config } from 'tailwindcss';
import uiKitConfig from '../../packages/ui-kit/tailwind.config';

const config: Config = {
  ...uiKitConfig,
  darkMode: ['variant', '&:is(.dark *):not(.light *)'],
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
};

export default config;
