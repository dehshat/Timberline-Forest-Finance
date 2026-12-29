# Architecture

Timberline 9 is a Kotlin Android app around a web interface, with the money, the language model and the storage on the native side.

```
web/ (interface and 3D, no build step)         android/ (Kotlin)
  home/  screens of 9.0                          MainActivity   locked-down WebView, sharing, photo picker
  engine/ islands, blueprints, animals    <-->   NativeBridge   the only door between the two
  ai/    Pip: questions, tools, checks           Core + Vault   money engine on an encrypted Room database
  net/   Together: sign-in, live updates         Brain          llama.cpp with the bundled model
  js/*   the version 6 valley                    PictureText    ML Kit text reading, on the phone
         |                                       sms/           receiver, only in the "sms" build
         v
core/ (Kotlin Multiplatform): ledger rules, bank message parser    supabase/: tables, rules, functions for Together
```

## One money engine

`core/src/commonMain/kotlin` holds every rule about money: recording, reversing, goals, budgets, the waiting list, what-if sums, duplicate checks and reading bank messages. Android compiles that source directly. The browser build uses the same code compiled to `web/js/core/engine.mjs` (`npm run core` rebuilds it), so tests in a browser exercise the real rules.

The engine is a function from a command to events. Entries are added and reversed, never edited in place. Amounts are whole numbers of the smallest unit. A command id makes a repeated tap harmless.

## Worlds

A world is a *blueprint*: a small JSON document with a theme, terrain, buildings, wildlife, light and placed objects, checked by `validate()` in `web/js/engine/blueprint.js`. The model, a person or a group can only ever propose a blueprint or an edit to one. `island.js` turns it into geometry from a seed, so the same blueprint gives the same place on every phone. Progress comes from recorded savings and nothing else.

There are 14 themes, 70 buildings and 25 kinds of animal, all built in code. Three.js r178 is vendored.

## Pip

`web/js/ai/brain.js` runs each message in two short steps with a fixed grammar: the model picks one tool by name, then fills in only the choices that tool needs. Amounts, percentages and dates are taken from the message by code. `tools.js` does the sums and writes every sentence that has a figure in it. The model writes freely only in open conversation, and `trusted()` drops replies that contain prices, large numbers or claims to have done something. Changes are proposals with a button. See [AI_MODEL_SETUP.md](AI_MODEL_SETUP.md).

## Together

The phone calls Postgres functions through Supabase. Tables can't be written directly, and reads go through functions that apply each member's privacy setting. Live positions and "something changed" notices go over private realtime channels. See [MULTIPLAYER_SETUP.md](MULTIPLAYER_SETUP.md).

## Data on the phone

| What | Where |
|---|---|
| Entries, goals, waiting list, suggestions | Room database, each row sealed with AES-GCM, key in Android Keystore (`timberline.core.v1`) |
| Version 6 ledger | `forest.bin`, key `timberline.ledger.v1`, read by the old valley and never overwritten if it can't be read |
| Together sign-in token | Sealed with the same Keystore key, left out of backups |
| Settings, the last few messages with Pip | WebView local storage in the app's private folder |
| SMS switch | DataStore, `sms` build only |

## Why not something else

- **A game engine or native UI.** The version 6 interface and 3D code were already web code that worked offline, and a rewrite would have dropped 118 lessons and games.
- **WorkManager.** Nothing here runs in the background. Together syncs while the app is open.
- **A second small model for tool calls.** One model with a grammar chose the right tool in 57 of 63 test questions, so a second one wasn't worth its size.
