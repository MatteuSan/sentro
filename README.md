# Sentro
A TypeScript design-token package for isolated registries, DTCG import, and build-time CSS generation. The original Sass implementation remains maintained as `@matteusan/sentro-sass`.

## TypeScript package
```sh
npm install @matteusan/sentro
```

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
const color = primitive.tokens.get('color.brand.500');
```

Import the published starter stylesheet with `import '@matteusan/sentro/styles.css'`. Generate project-specific CSS with `sentro-css`; it runs Linaria extraction internally, so consumers do not configure a Linaria plugin:

```sh
npx sentro-css ./tokens.json --prefix acme --namespace primitive --context theme --separator . --out ./dist/tokens.css
```

See the [TypeScript API guide](https://sentro.matteusan.com/docs/api/typescript) for registry, DTCG, and CSS generation details, and the [feature-targeting guide](https://sentro.matteusan.com/docs/api/feature-targeting) for component style authoring in TypeScript and Sass.

## Sass compatibility
Install the separately maintained Sass package to continue using the existing mixins and functions:

```sh
npm install @matteusan/sentro-sass
```

## Showcase
#### Sass input
```scss
@use 'pkg:@matteusan/sentro-sass' as sentro with (
  $prefix: 'sdc',
  $context: 'theme'
);

:root {
  @include sentro.token-config(
    $primary: (
      'default': #122c53,
      'light': #536b99,
      'dark': #061021,
      'ink': #fff
    ),
    $secondary: (
      'default': #ffac00,
      'light': #ffd77e,
      'dark': #533800,
      'ink': #000
    ),
    $radius: (
      'small': 0.3rem,
      'medium': 0.5rem,
      'large': 0.7rem
    ),
  );
}

.my-button-theme {
  background: sentro.key-create('button-fill', 'secondary');
  color: sentro.key-create('button-ink', 'secondary-ink');
  border-color: sentro.key-create('button-border', 'secondary');
  border-radius: sentro.key-create('button-radius', 'radius-small');
}
```

#### CSS Output
```css
:root {
  --sdc-theme-primary: #122c53;
  --sdc-theme-primary-light: #536b99;
  --sdc-theme-primary-dark: #061021;
  --sdc-theme-primary-ink: #fff;
  --sdc-theme-secondary: #ffac00;
  --sdc-theme-secondary-light: #ffd77e;
  --sdc-theme-secondary-dark: #533800;
  --sdc-theme-secondary-ink: #000;
  --sdc-theme-radius-small: 0.3rem;
  --sdc-theme-radius-medium: 0.5rem;
  --sdc-theme-radius-large: 0.7rem;
}

.my-button-theme {
    background: var(--sdc-button-fill, var(--sdc-theme-secondary));
    color: var(--sdc-button-ink, var(--sdc-theme-secondary-ink));
    border-color: var(--sdc-button-border, var(--sdc-theme-secondary));
    border-radius: var(--sdc-button-radius, var(--sdc-theme-radius-small));
}
```