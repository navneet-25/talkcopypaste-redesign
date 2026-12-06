# TalkCopyPaste — marketing site

Static rebuild of [talkcopypaste.com](https://www.talkcopypaste.com) in the brand's own palette: studio paper, navy ink and signal orange, with Fraunces for display type and Geist for UI.

- Live: https://talkcopypaste-redesign.vercel.app
- Repo: https://github.com/navneet-25/talkcopypaste-redesign

Design references the *feel* of modern voice-AI sites (large editorial serif, scroll-driven transcript cleanup, waveform pill) but the layout, copy and components are original for TalkCopyPaste. The hero signal strip runs raw voice left to right through the listening notch and out as clean text.

## Stack

Plain HTML + CSS + vanilla JS. No build step, no framework, no dependencies.
Deployed on Vercel as a static site.

## Structure

```
index.html              all sections
assets/css/styles.css   design tokens, layout, motion
assets/js/main.js       scroll progress, reveal, scrub story, counters, marquee, tilt, copy
assets/img/             wordmark + favicon (SVG)
```

## Motion

- Hero: line-mask title reveal, rotating circular text ring, full-width signal strip (raw voice → listening notch → clean text), animated waveform pill and signal line.
- Cleanup section: scroll-progress driven. Fillers get struck out one by one, then the cleaned sentence fades in word by word, then the "copied" state lands.
- Everything else: IntersectionObserver reveals, count-up numbers, scroll-linked marquee drift, pointer tilt on cards, animated speed bars.

`prefers-reduced-motion` is respected: all motion collapses and content renders in its final state.

## Run locally

```bash
python3 -m http.server 8899
```

Then open http://127.0.0.1:8899

## Deploy

Vercel, framework preset **Other**, no build command, output directory `.` (repo root).

## Notes

- All outbound links point to the live talkcopypaste.com pages.
- Copy is written for this build; the pricing facts (free forever, 2-minute clips, $29 one-time Pro, BYOK) follow the live site.
- No analytics or tracking is included.
