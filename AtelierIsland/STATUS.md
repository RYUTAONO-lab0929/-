# STATUS

ブラウザ3D試遊版（M1）を制作中。Unity未導入の環境のため、仕様01-2の手順に従いローカル試遊版と移植用の契約テストから始める。

|ID|担当|範囲|状態|
|---|---|---|---|
|M1-00|Claude統合|docs/CONTRACT.md|完了|
|M1-01|Codex|src/core, tests/core|進行中|
|M1-02|Claude|data/artworks, variants, assets/art|進行中|
|M1-03|Claude|src/world, data/island.json|進行中|
|M1-04|Claude|src/cast|進行中|
|M1-05|Codex|src/audio, data/cues.json|進行中|
|M1-06|Claude|src/ui|進行中|
|M1-07|Claude統合|src/main.js, index.html|待ち|
|M1-08|Codex + Claude|レビューと試遊|待ち|

起動: `cd AtelierIsland && node tools/play.mjs`　検査: `node tools/check.mjs`
