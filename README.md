# Cobblenav — Unofficial Bedrock Port

An unofficial port of [Cobblenav](https://github.com/gatekeep06/Cobblenav)
2.4.2, the Pokénav side mod for Cobblemon, to Minecraft Bedrock. It is an
add-on that runs on top of **Cobblemon Bedrock** and talks to it only through
the public [Cobblemon Bedrock API](https://github.com/ERT105/Cobblemon-Unofficial-Port-API).

> **This is an unofficial port.** It is not made, maintained or endorsed by
> the Cobblenav authors, by the Cobblemon team, or by Mojang, Microsoft, The
> Pokémon Company, Nintendo, Game Freak or Creatures Inc. Please report
> problems with this port here, not to the original mod.

## Credits

- **Cobblenav** by [gatekeep06](https://github.com/gatekeep06) and its
  contributors: <https://github.com/gatekeep06/Cobblenav>. The features,
  numbers, textures and translations of this port come from it. Ported with
  the original author's permission.
- **Cobblemon Bedrock API** (`BP/scripts/cobblemon-bedrock-api.js`), MPL-2.0.

## Requirements

- Minecraft Bedrock 1.26.50 or later.
- Cobblemon Bedrock **1.8.17** or later (API 31).

The manifests don't pin Cobblemon Bedrock's version, so a newer one never
shows a "missing dependency" error. Enable it yourself in the world: if it's
missing, the Pokénav says so in chat (`is Cobblemon Bedrock installed?`).

## Installing

1. Open `Cobblenav-<version>.mcaddon` (from the releases, or build it below).
2. In your world, enable Cobblemon Bedrock and this add-on, with this one
   **above** Cobblemon Bedrock in the pack list.
3. The content log should show `[cobblenav] registered in Cobblemon Bedrock…`.

## Status

| Feature | State |
| --- | --- |
| Project skeleton, registration with Cobblemon Bedrock | Done |
| Pokénav items (19 models + Old PokéNav) and the Pokénav frame (radial menu, clock) | Done |
| Location screen (buckets, sorting, refresh, biome, apply bucket, support menu) | Done |
| Biome names in every language (Bedrock has no biome lang keys: shipped in `lang/biomes/`) | Done |
| Item tooltips (Pokénav model, Fishingnav), as item lore | Done |
| Spawn details (Result, Rarity, Conditions, Anti-Conditions) and the spawn catalogue | Done |
| Herds (leader and followers, every member in the details, known by `percentage_for_known_herd`) | Done; a cell draws its leader three times, as one slot holds one picture (the details show the real followers) |
| Fishingnav (sky with clouds and the odd Wingull, buckets by depth, rod and bait, spawn details) | Done |
| Tracking from the Location screen (arrow and distance in the action bar) | Done |
| Pokéfinder (7 items, filter screen: name, properties, labels, EV yield, uncaught; count of matching Pokémon) | Done |
| Pokéfinder radar on the HUD (compass, coordinates, dots for the Pokémon that pass the filters) | Done |
| Crafting recipes (Pokénav, dyes, Gholdengo, Fishingnav, Pokéfinders) | Done |
| Server config (`/scriptevent cobblenav:config`) and catalogue command | Done |
| Contacts | Not in Cobblenav 2.4.2: its Contacts button is disabled and it keeps no battle statistics |
| Old PokéNav from fishing treasure | Not ported: creative only (Bedrock can't add to a vanilla loot table without replacing it) |

## Commands

They need operator rights (`/scriptevent`).

| Command | What |
| --- | --- |
| `/scriptevent cobblenav:config` | A form with the server options: hide unknown Pokémon (on by default here; off in the mod), hide the conditions of unknown spawns, hide "natural" block conditions, the share of a herd's members that must be registered for it to show (50 %). |
| `/scriptevent cobblenav:catalogue list` | Your catalogued spawn entries (`/pokenav catalogue` in the mod). |
| `/scriptevent cobblenav:catalogue grant id <entry>` | Catalogues an entry (`gastly-1`). `grant species <species>` and `grant all` catalogue every entry of a species or every entry; `revoke id <entry>` and `revoke all` remove them. |

For another player: `/execute as <player> run scriptevent cobblenav:catalogue …`.

## Waiting on the API

Nothing at the moment: everything in Cobblenav 2.4.2 is covered by the Cobblemon Bedrock API (3).

## Building

Requires Node.js 22.2 or later; no packages to install.

```
npm run build
```

It writes `dist/Cobblenav-<version>.mcaddon`. `npm run lang` only regenerates
`RP/texts/*.lang` from `lang/` (see [lang/README.md](lang/README.md)).

The build also regenerates these files; edit their sources, not them:

| Generated | From |
| --- | --- |
| `RP/texts/*.lang` | `lang/` (`tools/build-lang.mjs`) |
| `BP/items/`, `RP/textures/item_texture.json` | `BP/scripts/pokenav/items.js` (`tools/gen-items.mjs`) |
| `RP/ui/` | the layouts in `BP/scripts/**/layout.js` (`tools/gen-ui.mjs`) and the radar in `BP/scripts/pokefinder/hud.js` (`tools/gen-hud.mjs`) |
| `RP/textures/cobblenav/gui/generated/` | the screen colors in `tools/gen-textures.mjs` and `BP/scripts/fishing/colors.js` |
| `BP/recipes/`, item tags | `data/mod/` (`tools/gen-recipes.mjs`, see [data/README.md](data/README.md)) |

Screen layouts use the mod's GUI pixel coordinates, so they can be checked
against the Kotlin source; the script reads its slot numbers from the same
file the UI is generated from.

The version lives in `package.json`, both manifests and
`BP/scripts/main.js`; the build stops if they don't match.

## Layout

| Path | What |
| --- | --- |
| `BP/` | Behavior pack: items and the script (`scripts/main.js`). |
| `RP/` | Resource pack: textures, screens (`ui/`) and texts. |
| `lang/` | Lang sources: the mod's files and this port's additions. |
| `data/` | The mod's recipes and item tags, converted at build time. |
| `tools/` | Build scripts. |

## License

[Mozilla Public License 2.0](LICENSE), like Cobblenav. Files derived from the
mod (translated code, textures, texts) keep the MPL-2.0 notice. Cobblenav is
Copyright (c) 2024 gatekeep06.
