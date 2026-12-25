# `@matteusan/sentro`

The TypeScript design-token package provides isolated registries, DTCG Format Module JSON import, and build-time Linaria
CSS extraction.

```sh
npm install @matteusan/sentro
```

Create independent registries and import designer handoff data:

```ts
import { createRegistry } from '@matteusan/sentro';
import tokens from './tokens.json';

const primitive = createRegistry({
  prefix: 'acme',
  namespace: 'primitive',
  context: 'theme',
  separator: '.',
});

primitive.tokens.create(tokens);
const cssVariable = primitive.tokens.get('color.brand.500');
```

The package publishes a starter stylesheet at `@matteusan/sentro/styles.css`. For project-specific DTCG tokens, use the
`sentro-css` command to generate CSS; the command runs the Linaria extractor for you, so no consumer-side Linaria
configuration is needed:

```sh
npx sentro-css ./tokens.json --prefix acme --namespace primitive --context theme --separator . --out ./dist/tokens.css
```

The CLI validates and resolves the DTCG document before writing the extracted stylesheet. Sass consumers can continue
using the separately maintained [`@matteusan/sentro-sass`](https://www.npmjs.com/package/@matteusan/sentro-sass)
package.

Use the [`featureTargeting` API](https://sentro.matteusan.com/docs/api/feature-targeting) to include categorized
component styles from TypeScript or Sass.
