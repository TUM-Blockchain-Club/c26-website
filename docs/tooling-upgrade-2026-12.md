# Tooling upgrade, December 2026

- **pnpm 11.28.9** (`packageManager`), Node 22 (`engines`; pnpm 11 needs it). Overrides and the
  packages allowed to run install scripts live in `pnpm-workspace.yaml`; pnpm 11 ignores the
  `pnpm` field in `package.json`.
- **Storybook 11** on `@storybook/nextjs-vite`. All `storybook` and `@storybook/*` packages must share
  one major version. Stories sit next to their components in `components/`. Commit
  `.storybook/storybook.lock` when Storybook changes it.
- **ESLint 9** with the flat config in `eslint.config.mjs`. ESLint 10 has to wait until
  `eslint-plugin-react`, `eslint-plugin-import` and `eslint-plugin-jsx-a11y` support it.
- Values only the browser knows (storage, clock, URL) are read behind `hooks/useHydrated.ts`
  instead of being set from an effect.
