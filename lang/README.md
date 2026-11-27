# Lang sources

`RP/texts/*.lang` is generated from these files by `npm run lang` (also run
by `npm run build`). Edit here, never in `RP/texts`.

| Folder | What |
| --- | --- |
| `mod/` | Cobblenav's own lang files (`en_us` is the source text), copied verbatim from the mod. |
| `port/` | Keys this port adds for Bedrock-only texts, same format. A key here overrides the mod's. |

Every language starts from `en_us`, so a missing translation shows in English, as in Java. The build also writes `<key>.prefix` (the text before `%s`) for every key with a parameter: a chest screen label can't fill one in, so it shows the prefix and the value apart.

## License

The files in `mod/` come from Cobblenav (https://github.com/gatekeep06/Cobblenav),
Copyright (c) 2024 gatekeep06, and like the rest of this repository are
subject to the terms of the Mozilla Public License, v. 2.0. JSON can't hold
the notice, so it lives here:

> This Source Code Form is subject to the terms of the Mozilla Public
> License, v. 2.0. If a copy of the MPL was not distributed with this
> file, You can obtain one at https://mozilla.org/MPL/2.0/.
