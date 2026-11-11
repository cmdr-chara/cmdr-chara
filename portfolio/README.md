# Chara · Waterfall

A small playable portfolio with Frisk exploring Waterfall and Chara presenting projects in a shop. English and Italian are available throughout the game. You can switch language while reading a conversation.

[Open the portfolio](https://cmdr-chara.github.io/cmdr-chara/) · [Read the profile](https://github.com/cmdr-chara)

## Controls

- Arrow keys or WASD: move (and step `←` / `→` between pages in shop stories).
- Z or Enter: interact, confirm battle actions, and advance completed text.
- X or Shift: reveal text, go back, or hold during enemy turns in battle for `0.5×` Focus micro-dodging. Escape leaves a long shop conversation, opens the **Attack Lab** in battle, or closes the text portfolio.
- C: inventory and stats (or Attack Lab in battle). L or IT / EN: language.
- M: audio. F: fullscreen. Phones have touch controls.

Direct links are also supported: `?project=songlass` (or `deltamod`, `synara`, `speedtest-cli`, `chara-toolkit`), `?shop=1`, `?fight=1` (or `?fight=ATK-01`..`ATK-12` / `?lab=1` for individual battle patterns), `?view=text`, and `?lang=en` / `?lang=it`.

The shop's Projects menu opens project stories and repository links. Talk includes the presentation, tools, contact link, conversations about the shop, and an optional **Spar / Sfida** UT × DR encounter (whose Pacifist or Fighter completion unlocks walking as Chara in Waterfall via the shop or the travelers' chest). The profile README also lists projects and contributions directly, so playing is optional.

## Run locally

From the repository root:

```sh
python3 -m http.server 8000 --directory portfolio
```

Open http://localhost:8000. The site is static and needs no installation or build step.

To run the zero-dependency contract and dialogue-bounds checks locally:

```sh
node --test tests/portfolio-contracts.test.mjs tests/battle-contracts.test.mjs
```

## Browser storage and attribution

Gameplay progress, language and audio preferences are stored in the visitor's browser. The portfolio has no contact form, analytics script or application backend. External project and credit links open their respective sites.

This is an independent fan portfolio. Original game assets, the shop illustration and music belong to their respective authors; see [credits](CREDITS.md). This directory contains only the standalone overworld and its required media.
