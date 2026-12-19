/* Renders the still photos the page opens on (assets/poster-wide.jpg, assets/poster-tall.jpg) from the real room.
   Re-run after changing how the room looks at the top of the page, so the hand-off from photo to live room stays seamless.
   Needs Node and Playwright with Chromium (npm i -D playwright && npx playwright install chromium) and the site served on
   :8000 (npm run serve). Usage: node scripts/make-posters.cjs [http://localhost:8000/]
   It renders the high tier with the full textures, waits for every texture and model, hides all the HTML over the room
   and saves the canvas. Works without a GPU (software rendering), just slowly: allow a few minutes. */
const {chromium} = require('playwright');
const path = require('path');
const base = process.argv[2] || 'http://localhost:8000/';
const shots = [
  {file: 'poster-wide.jpg', w: 1920, h: 1080},
  {file: 'poster-tall.jpg', w: 860, h: 1864},
];
(async () => {
  const exe = process.env.CHROME_PATH;   // optional: a specific Chromium
  const b = await chromium.launch({executablePath: exe || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const s of shots) {
    const p = await b.newPage({viewport: {width: s.w, height: s.h}, deviceScaleFactor: 1});
    await p.goto(base + '?q=high&tex=full&snap=0');
    await p.waitForFunction(() => window.S && S.loaded && window.__assetsReady && __assetsReady(), null, {timeout: 600000});
    await p.addStyleTag({content: '#stage>*:not(#gl){visibility:hidden!important} #top,#cur{display:none!important}'});
    await p.waitForTimeout(25000);   // let the camera settle, the models pop in and the shadows refresh
    const jpg = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => {   // grab right after a frame is drawn
      __LK.render(0); r(document.getElementById('gl').toDataURL('image/jpeg', .82));})));
    require('fs').writeFileSync(path.join(__dirname, '..', 'assets', s.file), Buffer.from(jpg.split(',')[1], 'base64'));
    console.log('saved assets/' + s.file);
    await p.close();
  }
  await b.close();
})();
