# Portfolio

The home page presents seven interactive projects, four current engineering and product case studies plus two legacy case studies, open source contributions and contacts, in English and Italian. The playable version lives in `game/`: Frisk explores Waterfall and Chara presents the original seven projects in a shop.

[Open the portfolio](https://cmdr-chara.github.io/cmdr-chara/) · [Play the game](https://cmdr-chara.github.io/cmdr-chara/game/) · [Read the profile](https://github.com/cmdr-chara)

- `index.html`: home page text. Italian is in the page, English in `data-en`.
- `site.js`: language switch, project selection and media previews.
- `heart.js`: the project cursor and pointer-driven lighting on the chrome heart. The RGB channels of `images/heart-reflection.webp` encode reflection vectors. Touch devices and reduced motion use the still render.
- `game/portfolio.js`: the shop's projects and stories.
- `projects/`: redirects old links to the home page.

## Project images

- Revin: screenshot from `assets/readme/home.webp` in the upstream repository at revision `8ad838c`.
- Blood Anything: static screenshot from `docs/assets/translate.png` at revision `c70a383`, converted to WebP.

## Game controls

- Arrow keys or WASD: move.
- Z or Enter: interact and advance completed text.
- X: reveal text or go back. Escape also leaves a long shop conversation.
- C: inventory and stats. L or IT / EN: language.
- M: audio. F: fullscreen. Phones have touch controls.

The shop's Projects menu opens project stories and repository links. Talk includes the presentation, tools, contact link and conversations about the shop.

## Run locally

From the repository root:

```sh
python3 -m http.server 8000 --directory portfolio
```

Open http://localhost:8000. The site is static and needs no installation or build step.

## Browser storage and attribution

Gameplay progress, language and audio preferences are stored in the visitor's browser. The portfolio has no contact form, analytics script or application backend. External project and credit links open their respective sites.

This is an independent fan portfolio. Original game assets, the shop illustration and music belong to their respective authors. See [credits](game/CREDITS.md). The home page uses [Instrument Sans](OFL.txt), [Bricolage Grotesque](OFL-bricolage.txt) and [Anton](OFL-anton.txt) under the SIL Open Font License.

The case study section uses screenshots from the actual projects: EvidenceForge, Last Call and Blood Glass from their repository documentation; CoolPath Live and Chara Studio from their public websites; PulseDock from a locally built dashboard monitoring four test services, including a degraded and an unavailable endpoint. See linked documentation for evidence and demo limitations. EvidenceForge, CoolPath Live and Songlass are grouped in the collapsed legacy selector.
