# Credits / 素材与授权

| Item | Author | Source | License | Used for |
|---|---|---|---|---|
| 16x16 DungeonTileset II v1.7 | 0x72 (Robert) | https://0x72.itch.io/dungeontileset-ii | CC0 1.0 | Miner, enemies, floor, walls, columns, lift gate, hearts, XP shards, lantern icon. The original sheet is shipped unchanged as `public/assets/atlas.png`; `public/assets/atlas.json` is generated from the pack's `tile_list_v1.7` by `scripts/build-atlas.mjs`. The pack README is kept in `public/assets/licenses/0x72-README.txt`. |
| Fusion Pixel Font 12px proportional (zh_hans), v2026.11.10 | TakWolf and contributors | https://github.com/TakWolf/fusion-pixel-font | SIL Open Font License 1.1 | All in-game text (English and Simplified Chinese). License text: `public/assets/fonts/fusion-pixel-OFL.txt`. |
| Phaser 4.2.1 | Phaser Studio | https://phaser.io | MIT | Game engine (npm dependency). |

## Generated content / 生成内容说明

- **Code**: the game code, tests and build scripts were written by an AI coding agent under the direction of the project owner.
- **Graphics**: lantern glow, pulse rings, charge telegraphs, damage indicators, the lantern pointer and the lift glow are drawn procedurally in code at runtime. The itch.io cover `docs/itch/cover.png` is composed by `scripts/make-cover.mjs` from the same 0x72 atlas and Fusion Pixel font. No AI-generated images are included.
- **Audio**: all sound effects are synthesized at runtime with the Web Audio API. No audio files are included.
- **Text**: English and Chinese UI strings and the itch.io store page copy were written by the AI coding agent.
