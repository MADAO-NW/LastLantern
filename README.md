# Last Lantern / 矿灯未熄

A small browser survival game about a miner and one lantern. The power is out, the lift returns in six minutes, and your lantern is both your gun and your trap: carry it to shoot sparks, or drop it in the path of the horde and dare yourself to circle back for it.

一盏矿灯，既是枪也是陷阱。断电的废矿里，升降梯还要六分钟才回来——提着灯边走边打，还是把灯放在怪群的必经之路，赌自己能绕回来取？

Built with Phaser 4 + TypeScript + Vite. Runs entirely in a desktop browser (Chrome / Safari), keyboard only. English and Simplified Chinese.

## Play locally / 本机试玩

Requirements: Node.js 24 (`/usr/local/bin/node` on this machine) and npm. Do **not** use the Node bundled inside ChatGPT.app — macOS code signing prevents it from loading Vite's native module.

```bash
npm install
npm run build
npm run preview      # open http://localhost:4173
```

For development with hot reload (test hooks enabled):

```bash
npm run dev          # http://localhost:8080
```

### Controls / 操作

| Key | Action |
|---|---|
| WASD / Arrow keys | Move |
| Space | Drop the lantern (when fully charged) / pick it up (when standing next to it) |
| Esc / P | Pause menu (volume, language, restart, back to title). Switching tabs or windows also pauses. |
| 1 / 2 / 3 | Choose an upgrade on level-up |
| R | Play again on the result screen |
| L | Switch language on the title screen |

## Checks / 测试

```bash
npm run check        # typecheck → unit tests → production build → dist check → browser E2E
```

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run test:unit` | Vitest unit tests for pure game rules in `src/core/`, i18n and tuning |
| `npm run build` | Production build into `dist/` (relative paths, no test hooks) |
| `npm run check:dist` | Fails if `dist/` contains test hooks or the template telemetry host, or exceeds 4 MB |
| `npm run test:e2e` | Test build into `dist-test/`, then Playwright in Chromium and WebKit |
| `npm run screenshots` | Regenerate the six delivery screenshots in `docs/screenshots/` (not part of `check`) |
| `npm run atlas` | Regenerate `public/assets/atlas.json` from the original asset zip in `assets-src/` (only needed when the frame list changes) |
| `npm run package:itch` | Production build + dist check, then zip `dist/` into `artifacts/itch/last-lantern-v<version>-html5.zip` (`index.html` at the zip root) and validate it against itch.io's limits and case-sensitive paths |
| `npm run cover` | Regenerate the itch.io cover `docs/itch/cover.png` (630×500) from the game's own atlas and font |

Current gate: 54 unit tests and 43 browser tests (each run in Chromium and WebKit), including a full six-minute run, pause/visibility handling, bilingual UI, a world-bounds regression test and an itch.io-style cross-site iframe embed (960×540 scaling, no parent-page scrolling, auto-pause on focus loss).

E2E tests drive the real game with keyboard input and a virtual clock (`page.clock`), so a six-minute run completes in seconds. Test builds expose a read-only `window.__LL__` snapshot and accept `?seed=`, `?runSeconds=`, `?invincible=1`, `?locale=` and `?skipTitle=1`; production builds ignore these.

## Tuning / 调参

All feel-related numbers live in one file: [`src/config/tuning.ts`](src/config/tuning.ts) (speeds, fire interval, pulse radius/knockback, recharge time, enemy stats, XP curve). Change one value at a time and replay the same chase to compare.

## Project layout

```text
src/
  config/      tuning, display constants, spawn script, upgrade definitions
  core/        pure, unit-tested rules (rng, lantern state machine, upgrades, spawning, run state, settings)
  i18n/        en / zh-CN strings (zh-CN must have exactly the same keys — enforced by the type checker)
  scenes/      Boot, Title, Run, Hud, Pause, LevelUp, Result
  entities/    Player, Lantern, enemies, sparks, XP shards
  systems/     input, synthesized audio, tutorial hints, settings storage
  debug/       test hooks (test builds only)
tests/
  unit/        Vitest
  e2e/         Playwright (Chromium + WebKit)
scripts/       atlas builder, font coverage reader, dist checker, itch packager, cover generator
docs/          screenshots, the manual acceptance checklist and itch.io release material (docs/itch/)
```

## Screenshots / 截图

| | English | 简体中文 |
|---|---|---|
| Carry & shoot / 持灯走射 | ![](docs/screenshots/en-1-walk-and-shoot.png) | ![](docs/screenshots/zh-CN-1-walk-and-shoot.png) |
| Lantern trap / 放灯引怪 | ![](docs/screenshots/en-2-lantern-trap.png) | ![](docs/screenshots/zh-CN-2-lantern-trap.png) |
| Level up / 升级选择 | ![](docs/screenshots/en-3-level-up.png) | ![](docs/screenshots/zh-CN-3-level-up.png) |

Regenerate with `npm run screenshots` (fixed seed, Chromium).

## Manual acceptance / 手动验收

Things automation can't judge (feel, readability, real Safari, sound) are listed in [docs/manual-checklist.md](docs/manual-checklist.md).

## itch.io release / 上架

Step-by-step upload guide (Chinese): [docs/itch/upload-guide.md](docs/itch/upload-guide.md). Store page copy, tags and embed settings: [docs/itch/store-page.md](docs/itch/store-page.md). Playtest sheet: [docs/itch/playtest-sheet.md](docs/itch/playtest-sheet.md).

## Credits

See [CREDITS.md](CREDITS.md). Code is MIT licensed (see [LICENSE](LICENSE)).
