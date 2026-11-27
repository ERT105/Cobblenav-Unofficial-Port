# Data sources

`tools/gen-recipes.mjs` turns these into Bedrock files (also run by
`npm run build`). Edit here, never the generated files.

| Folder | What | Generates |
| --- | --- | --- |
| `mod/recipe/` | Cobblenav's crafting recipes, copied verbatim from the mod. | `BP/recipes/` |
| `mod/tags/` | Cobblenav's item tags (`cobblenav:pokenav`, `cobblenav:dyed_pokenav`, `cobblenav:pokefinder`). | `minecraft:tags` in `BP/items/` |

The conversion: `cobblemon:` items become Cobblemon Bedrock's (`cooblemon:`),
`*_mirrored` recipes are dropped (Bedrock mirrors shaped recipes by itself),
and tag ingredients stay tags.

## License

The files in `mod/` come from Cobblenav (https://github.com/gatekeep06/Cobblenav),
Copyright (c) 2024 gatekeep06, and are subject to the terms of the Mozilla
Public License, v. 2.0. JSON can't hold the notice, so it lives here:

> This Source Code Form is subject to the terms of the Mozilla Public
> License, v. 2.0. If a copy of the MPL was not distributed with this
> file, You can obtain one at https://mozilla.org/MPL/2.0/.
