# Cobblenav Unofficial Port — brief for the agent

Port of [Cobblenav](https://github.com/gatekeep06/Cobblenav) 2.4.2 (the
Cobblemon "Pokénav" side mod) to Minecraft Bedrock, as an **add-on that runs
on top of Cobblemon Bedrock** (the Cooblemon project). This repository starts
empty: your job is to create the project and port the mod's features.

**Talk to the user in Spanish. Everything in this repository is in English**:
code, identifiers, comments, README and docs. The `en_us` lang file is the
source text; add the other languages the mod ships (`es_es`, `pt_br`,
`ru_ru`, `zh_cn`) with the mod's own translations.

## Where things are

| What | Path |
| --- | --- |
| The original mod's source (Kotlin, MPL-2.0) | `Recursos/cobblenav/` (also at `C:\Proyectos\cooblemon-bedrock\recursos\cobblenav`) |
| Cobblemon Bedrock (base add-on) repository | `C:\Proyectos\cooblemon-bedrock` — **read only**, never edit it |
| Add-on API reference | `C:\Proyectos\Cobblemon-Unofficial-Port-API\docs\REFERENCE.md` |
| Add-on guide | `C:\Proyectos\Cobblemon-Unofficial-Port-API\docs\README.md` |
| Chest screen recipe (menus) | `C:\Proyectos\Cobblemon-Unofficial-Port-API\docs\CHEST_SCREENS.md` |
| The API, public repository (library, docs, example) | `C:\Proyectos\Cobblemon-Unofficial-Port-API` = `github.com/ERT105/Cobblemon-Unofficial-Port-API`: library in `api/dist/` (`cobblemon-bedrock-api.js` + `.d.ts`), version 1.35.0 (API 31) |
| Working example add-on | `C:\Proyectos\Cobblemon-Unofficial-Port-API\examples\example-addon\` (manifests, `BP/scripts/main.js`, `README.md`) |

The example's **Spawn Radar** (`ejemplo:radar`) and **`ejemplo:fishing`**
are small prototypes of the Location screen and Fishingnav built on this
same API. Start by reading them.

`Recursos/` contains another git repository. It is already in `.gitignore`;
keep it there so it isn't committed by accident.

## License

Cobblenav is **MPL-2.0** (Copyright (c) 2024 gatekeep06). Porting it is
allowed, with these conditions:

- Files derived from the mod (translated code, textures, models, lang
  texts) stay under MPL-2.0 and keep the notice at the top of each source
  file.
- Ship the MPL-2.0 text as `LICENSE` and credit the original author and
  repository in the README.
- Say clearly that this is an unofficial port, not made by the Cobblenav
  authors.

The Cobblemon Bedrock API library is MPL-2.0 as well: copying it into the
pack is fine.

## How the add-on talks to Cobblemon Bedrock

Only through the API, never by reading Cobblemon Bedrock's internals:

- `registerAddon({ addon: "cobblenav", version })`, then queries and
  actions through the client.
- `onCobblemonEvent(name, handler)` for events.
- The manifests **don't** depend on Cobblemon Bedrock's packs: Bedrock
  matches a pack dependency's exact version, so every base update showed
  "Missing dependency". The **minimum version is 1.8.17** (API 31, library 1.35.0), checked
  at runtime by `registerAddon` (the base rejects a newer API than its own).

What API 3 offers for each part of the mod:

| Cobblenav | API 3 |
| --- | --- |
| Location screen (spawns around you, by bucket) | `spawnTable({ player, area: true, bucket? })` |
| Spawn details (conditions, blocks, levels) | `spawnDetail(ids)` |
| Fishingnav | `fishingTable(player, bucket?)` + event `fishing` (close the screen on `stage: "approach"`, as the mod does on `FishTravelStartedEvent`) |
| Pokéfinder / tracking | `nearby({ player, radius ≤ 128 })` (shiny, alpha, level, distance, entryId) + event `wild_spawned` |
| Catalogue / encounters | event `pokemon_encountered` (`via`: battle, capture, scan) + `pokedex(player)` with forms |
| Contacts (battle statistics with players) | events `battle_start` / `battle_end` (`kind: "pvp"`) |
| Pokémon images | `sprites([{ species, form, shiny }])` (texture paths usable as-is) |
| Screens | the library's chest screen engine (`CHEST_SCREENS.md`) |

If something the mod does **can't be done** with the API, don't work around
it by touching Cobblemon Bedrock. Write it down (what's missing and why)
and tell the user. It goes into the next API version.

## Bedrock constraints to keep in mind

- There are no custom client screens like Java's. Use **chest screens** for
  menus (live updates, no reopening) and the HUD (action bar/title) for
  overlays like the Pokéfinder's tracking arrow. Script forms are a last
  resort.
- Every text the player sees goes through a lang key; no hardcoded strings.
- Per-player settings (the mod's client config) go in dynamic properties.
- Script startup has a time budget: load large tables lazily (`import()`),
  not at the top level.

## Suggested order

1. Project skeleton: BP/RP, manifests, the library,
   build script that produces a `.mcaddon`, README, LICENSE. Content log
   should show `[cobblenav] registered…`.
2. Pokénav item and main screen.
3. Location screen + spawn details.
4. Fishingnav.
5. Pokéfinder and tracking.
6. Catalogue, contacts, settings, recipes.

Compare each feature against the Kotlin source (`Recursos/cobblenav/common/`)
and keep its behavior and numbers. Show the user each stage working in game
before moving on; the user tests and sends screenshots.

## Working rules

- Commit only when the user says so. Ask which author name and email to
  use before the first commit (this repository is public).
- Never commit secrets or personal data.
- Don't copy anything from other Cobblemon Bedrock add-ons or third-party
  mods; only Cobblenav (MPL-2.0) and the public API.
