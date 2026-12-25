---
sessionId: session-261225-115027-aig9
---

# Requirements

### Overview & Goals
Replace the implementation in `packages/sentro` with a TypeScript design-token package using `@linaria/core`. Move the current Sass implementation into a separate maintained package, `@matteusan/sentro-sass`.

### Scope
- Support any number of independent registries, each configured with its own namespace/prefix, separator, and responsibility-specific tokens.
- Import the current DTCG Format Module JSON format, including nested groups, inherited types, primitive and composite token values, aliases/references, `$extends`, descriptions, deprecation metadata, and `$extensions` preservation.
- Carry forward useful token, key, breakpoint, validation/error, selector, and utility behavior with TypeScript/Linaria equivalents where applicable.
- Keep Sass consumers supported through the separate Sass package; the TypeScript migration does not remove or silently change that package.
- DTCG Resolver Module context sets and non-DTCG legacy JSON formats are outside this import scope.

### Acceptance Criteria
- Registries do not share mutable token, key, breakpoint, or configuration state; namespacing and separator configuration are per registry.
- DTCG input is validated before it enters the registry; invalid, unresolved, or cyclic references produce actionable errors.
- Sentro owns the build-time Linaria extraction and publishes generated CSS alongside the TypeScript package API, so consumers do not need to configure extraction.

# Technical Design

### Current Implementation
`packages/sentro/_index.scss` configures package-wide prefix/context/separator and forwards Sass modules. `core/_tokens.scss`, `core/_keys.scss`, and `core/_breakpoints.scss` each maintain private Sass module-global registries; selectors, validators, errors, and tools live in `core/` and `tools/`. Public behavior is documented in `docs/api/tokens.md`, `keys.md`, and `breakpoints.md`, with Sass-True coverage under `tests/core-tests/` and `tests/tools-tests/`.

`packages/sentro/package.json` currently exposes only `_index.scss` and depends on Sass. Root `gulpfile.ts`, `jest.config.ts`, and `tests/sass.test.ts` are Sass-specific; `tsconfig.json` excludes package TypeScript source.

### Key Decisions
- **Registry ownership:** use explicit instances created with registry-local options; each instance owns its token, key, and breakpoint state. This replaces hidden Sass global state and allows namespaces and separators to vary independently.
- **DTCG import boundary:** parse external JSON as `unknown`, validate and normalize it before registry mutation, then resolve references and inherited group metadata using a defined typed model.
- **CSS ownership:** generate Linaria-authored source and extract it during Sentro’s build, then publish the resulting CSS artifact; do not rely on runtime style injection or consumer-side Linaria setup.
- **Sass compatibility:** move the existing package and test surface to `packages/sentro-sass` and keep its Sass build/test path separate from the new TypeScript package.

### Proposed Structure & Contracts
- Add a TypeScript entry point and core modules under `packages/sentro/src/`; model registry settings and registry-owned token/key/breakpoint operations as typed APIs (for example, `createRegistry(options)` returning an isolated registry instance).
- Add DTCG parsing and normalization for group `$type` inheritance and `$extends`, all Format Module token types, whole-token curly-brace aliases, JSON Pointer references, composite values, `$description`, `$deprecated`, and preserved `$extensions`. Expose creation through the registry token API as `tokens.create(document)`, automatically distinguishing DTCG documents from regular nested JavaScript token objects; detect invalid structure, unsupported values, unresolved references, and cycles before committing imported data.
- Add a build-time emitter that derives CSS custom-property declarations from configured registry data and emits Linaria `css` source for extraction. Keep CSS-variable naming and useful token/key/breakpoint lookup behavior consistent with documented Sass behavior, while translating Sass-only mixins to appropriate TypeScript/Linaria APIs.
- Update package metadata and root build/test configuration so Sass and TypeScript packages have distinct exports, dependencies, artifacts, and commands.

### Architecture Diagram
```mermaid
graph LR
  JSON["DTCG JSON"] --> Importer["Validate and normalize"]
  Importer --> Registry["Explicit registry instance"]
  Registry --> APIs["Token key breakpoint APIs"]
  Registry --> Emitter["Linaria source emitter"]
  Emitter --> Extractor["Sentro build extraction"]
  Extractor --> CSS["Published CSS"]
```

### Risks
- DTCG references, inherited metadata, and composite token values require validation/resolution beyond a simple JSON-to-map conversion; perform these before registry mutation and report the failing path.
- Linaria extraction is a build-time concern; generated styles must be exercised through the real package build so a successful TypeScript compile alone does not mask missing CSS output.
- Moving the Sass package changes its package identity and import path; maintain its test/build coverage and update examples to point to the Sass package.

# Testing

### Validation Approach
- Keep Sass-True coverage running against `@matteusan/sentro-sass`, including existing core and tools tests.
- Add TypeScript tests for API behavior and per-instance isolation, and importer tests using representative DTCG fixtures.
- Run the new package build and inspect generated CSS and package exports, in addition to the TypeScript test suite.

### Key Scenarios
- Two registries use different namespaces and separators without affecting each other’s tokens, keys, breakpoints, lookups, or generated CSS.
- Token and key fallback/raw lookup, breakpoint configuration/query behavior, validation, and preserved utility behavior match their documented outcomes.
- Valid DTCG fixtures cover inherited types, each primitive/composite format type, metadata/extensions, `$extends`, curly aliases, and JSON Pointer references.
- Invalid documents, invalid references, and cyclic aliases fail with actionable paths; failed imports do not leave partial registry state.
- Build output contains extractable Linaria styles and the expected packaged CSS; Sass tests still run against the separate Sass package.

# Delivery Steps

### ✓ Step 1: Separate the maintained Sass package
The existing Sass implementation remains buildable and testable as `@matteusan/sentro-sass`.
- Move the current `packages/sentro` Sass entry point, `core/`, and `tools/` into `packages/sentro-sass` while preserving Sass behavior.
- Update Sass package metadata and export paths, the root local package dependency, and Sass test imports in `tests/sass.test.ts` and fixtures.
- Keep Sass build/test commands working against the new package and verify the existing Sass-True core/tools tests.

### ✓ Step 2: Implement isolated TypeScript registries and APIs
The TypeScript package has registry-local token, key, and breakpoint state with behavior covered by tests.
- Add typed source modules under `packages/sentro/src/` for registry creation, tokens, keys, breakpoints, validation/errors, selectors, and useful utilities currently forwarded by `core/_index.scss` and `tools/_index.scss`.
- Define registry configuration for independent prefix/context/namespace and separator behavior; ensure all reads and writes are scoped to one registry instance.
- Port documented lookup, fallback, binding, validation, registry enumeration, and breakpoint behavior into the TypeScript APIs.
- Add TypeScript tests for cross-registry isolation, naming/separator rules, lookup/fallback behavior, and validation; include package source in TypeScript checking.

### ✓ Step 3: Add the DTCG JSON importer
A registry can import validated DTCG Format Module JSON, including typed composites and references, without partial writes on failure.
- Add importer and normalization/resolution modules under `packages/sentro/src/dtcg/` that accept external data as `unknown` and validate group/token structure.
- Implement inherited `$type`, group `$extends`, all Format Module token types and composite values, metadata and `$extensions` preservation, curly-brace aliases, and JSON Pointer references.
- Detect malformed values, unresolved references, and cycles with source-path diagnostics before loading normalized tokens into the target registry.
- Add DTCG fixture tests for valid imports, nested/inherited cases, aliases and composite references, invalid inputs, cycles, and atomic failure.

### ✓ Step 4: Generate and publish Linaria CSS and package artifacts
`@matteusan/sentro` builds and publishes typed APIs plus CSS extracted by Sentro’s own Linaria build.
- Add the Linaria source emitter and build-time extractor integration that convert registry definitions into static custom-property CSS; include build tooling alongside `gulpfile.ts` or replace the Sass-only package build path as appropriate.
- Update `packages/sentro/package.json` exports, entrypoints, type declarations, CSS artifact metadata, and dependencies for the new TypeScript package.
- Update root scripts and TypeScript/Jest configuration to build and test both packages independently, while retaining the Sass package commands.
- Document the new TypeScript registry and DTCG import API, the generated CSS consumption contract, and the separate Sass package in `README.md` and relevant API docs.
- Verify the production build emits the expected CSS and distributable exports, and run TypeScript, importer, and legacy Sass suites.

### ✓ Step 5: Detect document format in token creation
The token API's `create` method accepts DTCG documents and regular nested JavaScript token objects while preserving named-token creation.
- Add an object-input overload to `create` that detects DTCG reserved fields and routes DTCG documents through normalization; route ordinary objects through nested token registration.
- Keep normalization and validation complete before mutating registry token state for DTCG input.
- Update tests, documentation, and the CSS build script to use the unified `create` call and verify both input formats and atomic failure behavior.