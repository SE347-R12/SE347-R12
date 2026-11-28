import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['{src,scripts}/**/*.spec.{ts,tsx,mjs}'],
          exclude: ['src/components/{react,svelte}/**/*.spec.{ts,tsx,mjs}'],
        },
      },
      {
        extends: true,
        resolve: { conditions: ['browser'] },
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['src/components/{react,svelte}/**/*.spec.{ts,tsx,mjs}'],
        },
      },
    ],
  },
});
