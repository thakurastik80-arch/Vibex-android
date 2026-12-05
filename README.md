# VIBEX ULTRA — FEEL EVERY BEAT. OWN YOUR VIBE.

Static PWA (HTML + CSS + vanilla JS, no build step, no libraries) with three Netlify Functions. Works in Spck Editor and on Netlify. Upgrade of VIBEX 2.0 Stage 2 (+ the 3.0 feature list). Your IndexedDB music library, likes, playlists and settings are untouched: every new feature uses new storage keys, and nothing is migrated destructively.

## Deploy (Netlify, from an Android phone)
1. Unzip, then upload the folder to a Git repo (Spck can do this) or drag it onto Netlify → *Add new site → Deploy manually*. Publish dir `.`; functions dir `netlify/functions` (already in `netlify.toml`).
2. Site settings → Environment variables (names unchanged):
   - `GEMINI_API_KEY` — Google Gemini key → enables VIBEX AI, Mood AI. Optional: `GEMINI_MODEL` (default `gemini-3.5-flash-lite`, falls back to `gemini-3.8-flash`), `ALLOWED_ORIGINS`, `AI_MAX_PER_MINUTE` (10), `AI_MAX_PER_HOUR` (400).
   - `YOUTUBE_API_KEY` — YouTube Data API v3 → online full songs. (Users can instead paste their own key in Settings.)
   - Radio needs no key.
3. Redeploy. Check: `/.netlify/functions/ai-chat` → `{"ok":true,"configured":true,"provider":"gemini"}`; `/.netlify/functions/radio?k=bollywood` → `{"stations":[…]}`.
4. Install: open the site in Chrome → ⋮ → *Install app*. The service worker cache is `vibex-ultra-1`; **bump it in `sw.js` on every release**. Keep the same domain so the existing TWA/`assetlinks.json` keeps working.
Spck's local preview can't run Netlify Functions: AI shows "backend not deployed here", radio falls back to calling the public directory directly.

## Folder structure
```
index.html  manifest.json  sw.js  netlify.toml  _headers  _redirects  assetlinks.json  .well-known/
css/styles.css (V6 base)   css/premium.css (neon/AMOLED/glass + ULTRA)
js/player.js     engine (V6) + gapless, volume, lazy art, genre tags, themes, live-stream support
js/queue.js      queue, smart shuffle, history + yearly counters, privacy switch
js/touchguard.js Magic Lock        js/mediasession.js  lock-screen controls
js/extras.js     vibes, stats, onboarding, sleep timer, visualizer (Bars/Rings/Wave/Aurora/World)
js/ui2.js        nav, library, search (songs/artists/albums + source filters), gestures, EQ treble, settings
js/playlists.js  playlists + smart playlists + sharing/import   js/profile.js  profile + custom accent
js/wrapped.js    Time Machine (week/month/year + share card)    js/radio.js    VIBEX Radio
js/mood.js       Mood AI                                         js/rooms.js    Listening Rooms (local demo)
js/ai.js         VIBEX AI (hologram reactor, chat, voice, commands)
netlify/functions/ai-chat.js (Gemini)   yt-search.js (YouTube)   radio.js (Radio Browser)
```

## Audit result (what already existed and was improved, not duplicated)
| Area | Status before | Done now |
|---|---|---|
| Equalizer | 10 bands, presets, bass, custom presets, reset | + Treble enhance, source-support note (phone songs only) |
| Lyrics | synced, auto-scroll, offset, LRCLIB search, .lrc import | kept (clear "no lyrics" messages) |
| Touch lock | Touch Guard | renamed **Magic Lock**, unchanged behaviour |
| Smart playlists | recent/most-played/liked views, AI playlists | + create/edit/reorder playlists, mood + genre playlists, add-to-playlist everywhere |
| Search | suggestions, history, local/online | + Artists/Albums results, source filters |
| Voice | commands in AI panel | + search, create playlist, radio, open Time Machine/Profile/Library, "lock mode" |
| Themes | 8 themes | + AMOLED Black / Neon Blue / Royal Purple / Aurora / Midnight / Custom accent colour |
| Sleep timer | 5–90 min, custom, fade | + Cancel button, expiry re-check when the app returns from background |
| Mini player | floating, swipes | kept |
| Time Machine | "My Vibe" daily stats | + weekly/monthly/yearly reports, shareable card, privacy controls |
| Performance | battery saver | + lazy artwork, `content-visibility`, battery-level auto saver, stream release |

## New in this build
VIBEX Radio (genre + mood live stations, next/previous, favourites, auto-reconnect) · Mood AI (mood chips, text or voice, verified songs, non-AI fallbacks) · profile (name, emoji/photo avatar, favourite songs/artists, preferences, themes) · playlist sharing (Web Share, copy link, JSON export/import with validation + preview, `#pl=` links) · genre tags read from songs (background, once per song) · World visualizer mode with beat-reactive background · hologram reactor AI orb · Listening Rooms (local demo) · history privacy (stop recording, clear all) · ULTRA splash.

## Needs external backend / configuration
- **VIBEX AI / Mood AI:** `GEMINI_API_KEY`. **Online full songs:** `YOUTUBE_API_KEY` (or user key). **Radio:** works if the Radio Browser directory is reachable.
- **Real-time Listening Rooms (cross-device, synced playback): NOT implemented — no real-time backend is configured.** Rooms are a labelled local demo (see below).

## Honest limitations
- **Listening Rooms:** rooms, codes, participants, shared playlist, suggestions and votes work but are stored on this phone only. Other devices cannot join live; playback is not synchronised (the UI says so). "Guests" are names you add by hand. A room can be shared as a one-time snapshot link (song names only, never audio).
- **Visualizer:** real audio analysis only for songs stored on your phone (needs Gapless or the equalizer on so Web Audio is active). YouTube/Audius/Apple/radio can't expose audio data, so those modes show an ambient animation and the player says so.
- **Equalizer / limiter:** phone songs only. **YouTube** pauses with the screen locked (Android/YouTube limit); phone songs, Audius, Apple previews and radio keep playing. Android may still throttle timers; the sleep timer re-checks on return.
- **Magic Lock** is an in-app guard. It cannot disable Android's touchscreen, notification shade, home/recents gestures or hardware buttons.
- **Radio:** stations are public streams from the community Radio Browser directory (https, non-HLS only); some are offline or region-limited. No streams are proxied or recorded.
- **Time Machine:** week/month use the last 800 plays; yearly totals only count from when this version started recording (earlier listening is unknown and not estimated). Genres exist only for phone songs with genre tags.
- **Mixed playlists:** phone songs and online songs use separate engines, so a mixed playlist plays the side you start on.
- **Gemini free tier:** Google may use submitted content to improve its products; limits are set by Google. Without user accounts the AI endpoint is protected only by origin checks and per-instance rate limits.
- Voice recognition needs a browser with SpeechRecognition (Chrome/Android) and usually internet; Hindi accuracy varies.

## What was actually tested (automated, in Node — not on a phone)
PASSED: syntax check of all 13 JS files + 3 functions; every script loads without error in a stubbed browser; 0 duplicate element IDs; every ID used by the scripts exists; every `data-open` has a handler; all HTML/CSS/SW file references exist; manifest/assetlinks valid JSON; CSS braces balanced; no hard-coded API keys; 26+16 voice-command cases; queue + smart shuffle; history dedupe, privacy switch, yearly counters, clear-all; week/month/year stats use only real data; smart playlists from genre tags; ID3 genre parsing; playlist import validation (garbage, wrong app/version, oversize, XSS-style fields, local keys/urls stripped); playlist link round-trip and truncation; room codes/join/sanitising; radio shaping. Backend functions against **mocked** APIs: `ai-chat` 38/38 (Gemini request shape, key only in header, fallback model, 429/403/5xx/timeouts, rate limits, origin checks), `radio` 12/12.
NOT TESTED: anything on a real browser or Android device (layout, touch gestures, Magic Lock, gapless/crossfade, lock-screen playback, PWA install, share sheet, voice/TTS, canvas card rendering, Web Audio visualizer); real calls to Gemini, YouTube, LRCLIB and Radio Browser. Do the checklist below on your phone.

## Phone checklist
1. Install PWA; add songs; play, queue (⋯ → Play next), mini player swipes, full-player swipes/double-tap.
2. Magic Lock: 🔒 → taps/scroll do nothing, music + visualizer continue; hold unlock 2 s; Back stays locked.
3. EQ: presets, bass, **treble**, save a preset; note changes when playing online/radio.
4. Lyrics: Find online, .lrc import, tap line, ±0.5 s. Visualizer: cycle to **World**.
5. Playlists: create, add from ⋯ and from online results, reorder, share link, export, import on another phone; Smart tab (needs songs with genre tags).
6. Radio: pick Bollywood/Chill, next/previous, ♥, airplane mode error + retry. Mood AI: mood + text + 🎙.
7. VIBEX AI: with and without key; say “search Arijit Singh”, “create a playlist”, “bollywood radio”, “अगला गाना”.
8. Time Machine: week/month/year, share card, Recording Off, Clear ALL. Profile: avatar, accent colour. Rooms: create, join, suggest, snapshot link.
9. Settings → Performance: Battery saver. Back up → clear → import.
