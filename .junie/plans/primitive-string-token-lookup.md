---
sessionId: session-261225-114157-148g
---

# Requirements

### Goal
Make every token lookup result an actual JavaScript primitive string, including color-alpha results, while keeping token color recognition internal.

### JavaScript constraint
A direct `tokens.get(name).alpha(50)` chain cannot coexist with `typeof tokens.get(name) === 'string'`: primitive strings cannot carry token-specific methods. The current `TokenReferenceValue extends String` is coercible to a string but remains an object. Extending `String.prototype` to force the chain would be global, non-token-aware behavior and is not recommended.

### Proposed behavior
- `tokens.get(name)` returns a primitive CSS variable string.
- `tokens.getWithAlpha(name, alpha)` returns a primitive CSS relative-color string.
- The registry checks internally whether the named token is a recognized color or an alias to one; non-color use continues to fail with `SentroError`.

# Technical Design

### Current Implementation
`packages/sentro/src/tokens.ts` declares `TokenApi.get()` as returning `TokenReference`. Its `TokenReferenceValue` subclass stores the color-eligibility result and exposes `.alpha()`. Existing `isColorToken()` analysis already recognizes color literals, DTCG color values, and registered color-variable aliases. `keys.ts` string-coerces `tokens.get()` because it currently receives the wrapper.

### Proposed API
- Change `TokenApi.get(name)` to return `string` and return the CSS variable directly.
- Add `TokenApi.getWithAlpha(name, alpha)` returning `string`. It will call the existing internal color analysis, reject non-colors using the current `SentroError` contract, normalize numeric alpha as today, and serialize through `colorWithAlpha()`.
- Remove the `TokenReference` interface and `TokenReferenceValue` wrapper. Simplify `keys.ts` to use the primitive result directly.
- Update `packages/sentro/src/tokens.ts`, `packages/sentro/src/keys.ts`, `tests/registry.test.ts`, and the TypeScript API examples in `docs/api/typescript.md`; update other examples only where they rely on wrapper coercion.

### Type System Discipline
Expose only the actual primitive result type, rather than a `String`-subclass type that looks string-like but is observably an object. Keep token provenance and color eligibility inside the registry operation.

# Testing

### Validation
- Assert `typeof tokens.get(colorName) === 'string'` and `typeof tokens.getWithAlpha(colorName, 50) === 'string'` alongside their exact CSS output.
- Cover color literals, DTCG colors, registered color aliases, and rejection of non-color tokens and non-color aliases.
- Run the TypeScript test suite and type-check after updating call sites and documentation examples.

# Delivery Steps

### ✓ Step 1: Make token lookups return primitive strings
`tokens.get()` returns a primitive string and no longer constructs a `String` subclass.

- Update `TokenApi.get()` and its implementation in `packages/sentro/src/tokens.ts` to return the CSS variable string directly.
- Remove `TokenReference` and `TokenReferenceValue` and simplify `packages/sentro/src/keys.ts` to consume the primitive directly.
- Update `tests/registry.test.ts` to assert the public return type and CSS variable output.

### ✓ Step 2: Add explicit token alpha lookup and migrate guidance
Color alpha lookup returns a primitive string through a named registry method, with color validation kept internal.

- Add `getWithAlpha(name, alpha): string` to `TokenApi` and implement it using the existing `isColorToken()` checks and `colorWithAlpha()` serializer.
- Test successful color, DTCG color, and registered color-alias lookups, plus rejection of non-color tokens and aliases.
- Replace chained-alpha examples in `docs/api/typescript.md` and update related call sites to reflect primitive-string behavior.