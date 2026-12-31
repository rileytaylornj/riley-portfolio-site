# Riley's studio

## Run it locally
The site is plain HTML and JavaScript, so there is nothing to install or build. It must be served over http (opening index.html directly won't load the 3D modules).

From inside this folder (the one with package.json):

    npm run dev

and your default browser opens http://localhost:8000 by itself once the server is up. This uses `npx serve` (Node.js 18+ needed; it downloads `serve` the first time). To start the server without opening a browser, use `npm run serve`.
No Node? Use Python instead: `python -m http.server 8000` (Windows) or `python3 -m http.server 8000`.


## v6 (2026-12-14)
- index.html: scroll-driven room tour (hero, 01 window, 02 desk, 03 library, 04 contact) with bold overlaid text, then Selected Work, What I do, About, Contact. Copy marked <!-- EDIT --> is placeholder.
- pc.js: occult battlestation (ornate ultrawide, tarot monitor, reliquary tower with coolant loop, rune keyboard).
- grimoire.js: glowing grimoire books. Add a project by appending an entry to S.books in index.html (fields are documented above the list: t, name, y, c, g, a, toy, tag, stack, what, hard, links); it is shelved, listed in Selected work and given links automatically.
- fidget.js: the small interactive toy under each opened book's cover (toy:'lock' dial and case reel, 'candles' draggable price chart with RSI and Bollinger bands, 'tickets' ticket-triage board with a workload forecast).
- fx.js: rain on the glass, lightning (click the window in the window view). The site has no sound.
- Escape closes an open book, resume, terminal or menu; with nothing open it glides back to the top of the page.

## v7 (2026-12-14)
- Content filled from Riley's resume: hero, window bio, desk skills, What I do, marquee, about, contact links and the terminal `resume` command.
- Books are now CS Lockbox (links to cslockbox.com) and the CS2 Market Analysis Bot (links to its GitHub repo), with new lock and chart glyphs. Opened books show real write-ups and link buttons.
- Desk lamp moved to the back-left corner with its arm reaching forward, so it no longer clips through the monitor.
- Still marked `<!-- EDIT -->`: what Riley is looking for next (About). Project years are blank until filled in.

## Phones (2026-12-15)
- The room used to ask for ~920 MB of GPU memory because every material loaded its own copy of the same 2K textures, so phone browsers killed the tab. Each texture file is now loaded and uploaded once and shared (desktop looks the same and uses ~550 MB).
- Phones and tablets load the small texture set in `tex/m/` (512 px max). `?tex=full` or `?tex=small` forces either set. If you regenerate a texture in `tex/`, also save a copy at most 512 px wide in `tex/m/`.
- If the 3D room can't start (no progress for 45 seconds, a WebGL error, or the browser drops WebGL), the page opens anyway with a note that gives the reason, and the rest of the site works. Add `?debug` to the URL for a live panel (device, GPU, load stage, errors) to screenshot.
- three.js r170 is served from `vendor/three` (MIT, see its LICENSE) with plain relative imports: no CDN and no import map, which older iPhone browsers lack.
- The loading bar creeps forward inside each stage and follows the real texture and model count, so it never sits still.
- Phones also get simpler (PCF) shadows, the lightest effects tier and half-size painted canvases; scratch canvases are freed because iOS caps total canvas memory.

## Speed (2026-12-17)
- `batch.js` merges every mesh that never moves into a few big meshes per material, and the skyline is built as one mesh: ~1,800 draw calls a frame became ~600. Anything you add that moves, hides or changes colour later must sit under an interactive object (`hot`) or be marked `userData.live = true` (on the mesh or its material), or it gets baked in place. `?merge=0` turns merging off to compare.
- The room opens on the small texture set; on desktop the full set streams in right after and replaces it, so the finished room looks the same. The vase, teacup and skull load after the room opens.
- The vase's refractive glass (which re-drew the whole room every frame) is only used on the high tier. The low tier (phones, slow GPUs, `?q=low`) also uses fewer lights. If frames stay slow the room steps down tiers by itself (`?fps` shows the numbers).

## Faster first view and less lag (2026-12-19)
- The hero no longer waits for the 3D room. The page opens straight away on a still photo of the room (`assets/poster-wide.jpg`, `assets/poster-tall.jpg` on portrait screens) with a slim progress line at the bottom, and the live room fades in over it once it's ready. If the room can't start, the photo stays.
- The photos are rendered from the room itself. After changing how the room looks at the top of the page, re-render them: `npm run serve`, then `node scripts/make-posters.cjs` (needs Playwright with Chromium; takes a few minutes without a GPU).
- Laptops with built-in graphics (Intel, AMD integrated, base Apple M chips) now use the lighter light rig: ~16 lights instead of ~21, keeping the bookshelf candle and the books' glow. Every light is part of every shader, so this makes the room both compile faster and draw faster. Desktop graphics cards keep the full rig.
- When frames are slow the room now drops effects first (high, medium, low) and only then lowers resolution, checking about once a second instead of every ~5 seconds. Very slow frames (under ~25fps) go straight to low.
- The rain on the window was measured and costs almost nothing; it was left as is.

## Security headers and sharing

`vercel.json` sends security headers with every page: a Content-Security-Policy (scripts only from this site; fonts only from
Google Fonts; no framing), `nosniff`, `X-Frame-Options: DENY`, a strict referrer policy, HSTS and a Permissions-Policy that
turns off camera, microphone and location. If you add a script, image or font from another site, add its host to the CSP
or the browser will block it. The link preview (`og:image`, `og:url`, canonical) points at https://riley-portfolio-site.vercel.app;
change those three tags in `index.html` if the site moves to its own domain. `assets/og.jpg` is the preview picture.

## Less memory on laptops (2026-12-30)
- After the room opens, desktops swap in sharper textures. Ten of the full-size maps in `tex/` are 2048 px, which took the room from ~260 MB to ~530 MB of graphics memory, enough for some laptop browsers to drop the room. Now only the high tier (desktop graphics cards) gets `tex/`; laptops with built-in graphics get `tex/l/` (1024 px max, ~8.5 MB instead of ~19 MB, ~370 MB in all). If you regenerate a texture in `tex/`, also save a copy at most 1024 px wide in `tex/l/` (and at most 512 px in `tex/m/`).
- Every script the room needs is listed as a `modulepreload` in the head, so the browser fetches them all at once instead of discovering them one import level at a time.

## Shader warm-up fix and on-device profiler (2026-12-31)
- The room pre-compiled its shaders while the screen was the current render target, but it draws into an HDR target, and three.js bakes that difference into every shader. So all ~47 pre-compiled shaders were the wrong ones, and ~65 shaders were compiled again, synchronously, on the first frame. That froze the page for seconds while the room appeared. `LK.compileAsync()` (render.js) now compiles for the real target, and the props use it too.
- Add `?prof` to the address to profile any device: about 20 seconds after the room opens, a report shows each loading step, shader compile time, main-thread freezes, CPU and GPU time per frame, downloads and errors, with a Copy button. Nothing runs without `?prof`.
- The room is drawn at 30 frames a second while only the rain, candles and monitor move, and at up to 60 for 1.5 s after any scroll, pointer, touch or key input and while the camera is gliding. High-refresh screens used to redraw it 144-175 times a second, keeping the graphics card fully busy. `?fpscap=N` sets the idle rate (0 = no cap). The quality guard now judges frames by how far they overshoot the cap, uses the median of each second, and only starts once the props and sharper textures are in, so load hitches no longer drop a fast PC to medium.
- The room waits up to 20 s (was 8 s) for shaders to finish compiling in the background before its first frame; the page stays usable meanwhile, and stopping early just moved the remaining compile into a freeze on the first frame.
- All tiers now use the lean light rig (~16 lights on medium and high, ~12 on low), Riley's choice: it builds shaders about a third faster, with a slightly darker bed and floor.
