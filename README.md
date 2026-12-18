# Video Editor Portfolio

Static site — no build step. Plain HTML/CSS/JS, GSAP + ScrollTrigger + Lenis from CDN.

## Run locally
```
npx http-server -p 5173 -c-1
```
Then open http://localhost:5173

## Where things live
| File | What |
|---|---|
| `js/content.js` | **All text, photos, videos, links.** Edit only this to fill in the client. |
| `css/style.css` | Design tokens at the top (`--accent`, fonts). Change `--accent` to re-skin. |
| `work.html` + `js/archive.js` | Archive page: every video, filter chips, 3–4 s hover preview with timeline bar (auto-plays the centred card on phones). Fill `archive` in content.js. |
| `js/main.js` | Renders content and runs animations (preloader, hero intro, word blur reveal, counters, wordmark reveal, lightbox). |
| `assets/img/` | portrait cut-out PNG, about photo, posters, client logos |
| `assets/video/` | short hover-preview loops only (≤3 MB each). Full videos go on YouTube/Vimeo/Bunny. |
| `CLIENT-BRIEF.md` | Checklist of everything to collect from the client. |

## Making hover previews (ffmpeg)
```
ffmpeg -ss 00:00:03 -t 5 -i input.mp4 -an -vf "scale=-2:720,fps=30" -c:v libx264 -crf 28 -preset slow -movflags +faststart assets/video/reel-1.mp4
ffmpeg -ss 00:00:03 -i input.mp4 -frames:v 1 -vf "scale=-2:1080" -q:v 80 assets/img/reel-1.webp
```

## Deploy
Drag the folder into Netlify, or push to GitHub → Vercel / Cloudflare Pages.
