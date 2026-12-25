---
title: TypeScript API
slug: /api/typescript
---
# TypeScript API

`@matteusan/sentro` exposes explicit registry instances. Each instance owns its tokens, keys, breakpoints, naming configuration, and validation settings; registries do not share mutable state.

## Create isolated registries

```ts
import { createRegistry } from '@matteusan/sentro';

const primitive = createRegistry({
  prefix: 'acme',
  namespace: 'primitive',
  context: 'theme',
  separator: '.',
});
const semantic = createRegistry({
  prefix: 'acme',
  namespace: 'semantic',
  context: 'theme',
  separator: '-',
});

primitive.tokens.configure({ color: { default: '#122c53', light: '#536b99' } });
primitive.tokens.get('color.light');
```

`registry.tokens`, `registry.keys`, and `registry.breakpoints` provide creation, validation, lookup/raw lookup, fallback, binding, filtering, and enumeration methods. `registry.selectors` and the exported `utilities` and `validators` provide TypeScript equivalents for the portable Sass helpers.

## Create tokens from objects or DTCG JSON

`tokens.create(group)` accepts a regular nested JavaScript token object or a DTCG Format Module document. It identifies DTCG input by its reserved fields, validates it, resolves aliases and JSON Pointers, and commits tokens only after the complete document succeeds. Existing single-token calls such as `tokens.create(name, value, metadata)` remain available.

```ts
import { createRegistry } from '@matteusan/sentro';
import designerTokens from './tokens.json';

const registry = createRegistry({ prefix: 'acme', namespace: 'primitive', separator: '.' });
registry.tokens.create(designerTokens);
```

Regular nested objects are registered as token groups using the configured separator. The DTCG Format Module path supports nested groups, inherited `$type`, group `$extends`, `$root` tokens, all Format Module token types and composites, `$description`, `$deprecated`, preserved `$extensions`, whole-token curly aliases, and same-document JSON Pointer references. DTCG Resolver Module context sets and non-DTCG legacy JSON formats are not accepted.

Malformed structures, unsupported values, unresolved references, and cycles throw `DtcgImportError` with the failing document path; a failed import leaves the registry unchanged.

## Generate and consume CSS

The package ships a starter stylesheet at `@matteusan/sentro/styles.css`. To generate styles for a project’s own DTCG file, use the `sentro-css` command:

```sh
npx sentro-css ./tokens.json \
  --prefix acme \
  --namespace primitive \
  --context theme \
  --separator . \
  --out ./dist/tokens.css
```

Sentro validates and normalizes the DTCG data, emits Linaria `css` source, and runs its build-time extractor. The resulting CSS contains static custom-property declarations and requires no Linaria setup in the consuming application.

## Author component styles

Use the [feature-targeting API](./feature-targeting) to include categorized component styles from TypeScript or Sass.

## Sass compatibility

The Sass API remains maintained in the separate `@matteusan/sentro-sass` package. See the [Sass token](./tokens) and [settings](./settings) API guides.