# Project guide

Sentro is an SCSS library for design tokens. The repository root is `/Users/matteu/PhpStormProjects/matteusan/sentro`.

## Structure

```text
sentro/
├── docs/                  # Project and API documentation
├── packages/sentro/       # SCSS package
│   ├── core/              # Token, key, breakpoint, and validation modules
│   └── tools/             # SCSS utility modules
├── tests/                 # Sass tests
│   ├── core-tests/
│   └── tools-tests/
├── .editorconfig          # Foundational code style guide
├── gulpfile.ts            # Sass build tasks
├── jest.config.ts         # Test configuration
├── package.json           # Scripts and package metadata
└── tsconfig.json          # TypeScript configuration
```

## Commands

- Run tests: `pnpm test:sass`
- Build Sass: `pnpm build:sass`
