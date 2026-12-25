---
title: Feature Targeting API
slug: /api/feature-targeting
---
# Feature targeting

Feature targeting lets component authors categorize style rules and include only the selected categories. Sentro follows the query composition used by Material Components Web and keeps feature names extensible. Common categories include `structure`, `animation`, `color`, and `typography`.

## TypeScript

Use `featureTargeting` to build a query, create a target for each category, then pass style content through `targets`. The content is returned when included and is `undefined` otherwise.

```ts
import { featureTargeting } from '@matteusan/sentro';

const query = featureTargeting.any('structure', 'color');
const colorTarget = featureTargeting.createTarget(query, 'color');
const colorStyles = featureTargeting.targets(colorTarget, 'color: var(--text-color);');
```

Queries can be nested. `all(...)` requires each child query to match, `any(...)` requires at least one child query to match, and `without(query)` negates one query. Empty `all()` includes every target; empty `any()` includes none.

## Sass

Sass exposes equivalent functions and a mixin through `@matteusan/sentro-sass`:

```scss
@use 'pkg:@matteusan/sentro-sass' as sentro;

@mixin button-styles($query: sentro.feature-all()) {
  $structure: sentro.feature-create-target($query, structure);
  $color: sentro.feature-create-target($query, color);

  .button {
    @include sentro.feature-targets($structure) {
      display: inline-flex;
    }

    @include sentro.feature-targets($color) {
      color: var(--text-color);
    }
  }
}

@include button-styles(sentro.feature-any(structure, color));
```

Pass a feature name directly as a query to include only that category. Compose queries with `feature-all(...)`, `feature-any(...)`, and `feature-without(...)`.