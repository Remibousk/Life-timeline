import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/nextjs-vite';

const dirname =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: [
    '@chromatic-com/storybook',
    '@storybook/addon-vitest',
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
    '@storybook/addon-onboarding',
  ],
  framework: '@storybook/nextjs-vite',
  viteFinal: async (viteConfig) => {
    const clerkMockPath = path.resolve(dirname, 'mocks/clerk.tsx');
    const existingAlias = viteConfig.resolve?.alias;

    return {
      ...viteConfig,
      resolve: {
        ...viteConfig.resolve,
        alias: [
          ...(Array.isArray(existingAlias)
            ? existingAlias
            : existingAlias
              ? Object.entries(existingAlias).map(([find, replacement]) => ({
                  find,
                  replacement,
                }))
              : []),
          { find: /^@clerk\/nextjs$/, replacement: clerkMockPath },
        ],
      },
    };
  },
};

export default config;
