// Tandem app test copy: opens the real index.html at iPhone size, signed in as a test user,
// with every GitHub request answered from test/fixture (saves stay in memory). Nothing reaches GitHub.
// Usage: node test/run.mjs [suite ...]   (suites are files in test/checks/, default: all)
// Output: test/out/<suite>/NN-step.png + test/out/report.md (pass/fail per step, with picture names)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appAt = f => pathToFileURL(path.join(here, '..', f)).href;
const fx = p => path.join(here, 'fixture', p);
const outDir = path.join(here, 'out');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// repos: extra board repos, { 'owner/repo': board JSON (object) }; any other repo answers 404. main: false = 404 for the main repo too, or a board object instead of fixture/board.json.
// conflict: 'owner/repo' whose next save answers 409 once.
async function openApp(browser, { board = 'hachi', me = 'lucasmasuno', signedOut = false, hash = '', width = 390, height = 844, file = 'index.html', repos = {}, main = true, conflict = null } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 768, hasTouch: width < 768,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  const MAIN = 'lucasmasuno/tasks', store = {};
  if (main) store[MAIN] = { data: typeof main === 'object' ? JSON.stringify(main) : fs.readFileSync(fx('board.json'), 'utf8'), sha: 'sha-0' };
  for (const [r, b] of Object.entries(repos)) store[r] = { data: JSON.stringify(b), sha: 'sha-0' };
  let n = 0, conflicts = conflict ? { [conflict]: 1 } : {};
  const saves = [], puts = [];
  await ctx.addInitScript(([b, me, out]) => {
    if (sessionStorage.getItem('t.init')) return; sessionStorage.setItem('t.init', '1');   // first load only
    if (out) localStorage.removeItem('tandem.gh');
    else localStorage.setItem('tandem.gh', JSON.stringify({ at: 'test-token', rt: 'test', exp: Date.now() + 864e5 }));
    localStorage.setItem('tandem.me', me); localStorage.setItem('tasks.board', b); localStorage.setItem('tasks.view', 'list');
  }, [board, me, signedOut]);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, async route => {
    const r = route.request(), u = new URL(r.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.hostname === 'api.github.com' && u.pathname === '/user') return json({ login: me });
    const bm = u.hostname === 'api.github.com' && u.pathname.match(/^\/repos\/([^/]+\/[^/]+)\/contents\/data\/(uat-)?board\.json$/);
    if (bm) {
      const s = store[bm[1]]; if (!s) return json({ message: 'Not Found' }, 404);
      if (r.method() === 'GET') return json({ sha: s.sha, content: Buffer.from(s.data).toString('base64') });
      if (r.method() === 'PUT') {
        const b = r.postDataJSON(); puts.push(bm[1]);
        if (conflicts[bm[1]]) { conflicts[bm[1]]--; s.sha = 'sha-' + (++n); return json({ message: 'conflict' }, 409); }   // someone else saved first
        s.data = Buffer.from(b.content, 'base64').toString('utf8'); s.sha = 'sha-' + (++n); saves.push(b.message); return json({ content: { sha: s.sha } });
      }
    }
    const m = u.hostname === 'api.github.com' && u.pathname.match(/\/contents\/(.+)$/);
    if (m) { const f = fx(path.basename(decodeURIComponent(m[1]))); if (fs.existsSync(f)) return route.fulfill({ status: 200, body: fs.readFileSync(f) }); return json({ message: 'Not Found' }, 404); }
    return route.fulfill({ status: 404, body: '' });   // nothing leaves the machine
  });
  const page = await ctx.newPage();
  const files = [];
  const reqs = [];
  page.on('request', r => { const m = r.url().match(/\/contents\/(data\/[^?]+)/); if (m) files.push(m[1]); const q = r.url().match(/api\.github\.com\/repos\/([^/]+\/[^/]+)\/contents\/(.+?)(\?|$)/); if (q) reqs.push({ repo: q[1], path: decodeURIComponent(q[2]), method: r.method() }); });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(appAt(file) + hash);
  if (!signedOut) await page.waitForFunction(() => /Synced/.test(document.querySelector('#sync')?.textContent || ''));
  else await page.waitForSelector('#signin', { state: 'visible' });
  return { ctx, page, errors, saves, files, puts, reqs, board: (r = MAIN) => store[r] && JSON.parse(store[r].data) };
}

const suites = fs.readdirSync(path.join(here, 'checks')).filter(f => f.endsWith('.mjs')).map(f => f.replace(/\.mjs$/, ''))
  .filter(s => process.argv.length <= 2 || process.argv.slice(2).includes(s));
fs.rmSync(outDir, { recursive: true, force: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const lines = ['# Tandem app test report', '', `Run ${new Date().toISOString()} · iPhone size 390×844 · sample data only (test/fixture)`, ''];
let fails = 0;
for (const s of suites) {
  const dir = path.join(outDir, s); fs.mkdirSync(dir, { recursive: true });
  const { default: suite } = await import(pathToFileURL(path.join(here, 'checks', s + '.mjs')).href);
  const env = await openApp(browser, suite.open || {});
  let i = 0; lines.push(`## ${suite.title || s}`, '', '| # | Step | Result | Picture |', '|---|---|---|---|');
  for (const [name, fn] of suite.steps) {
    i++; let ok = true, why = '';
    try { const r = await fn(env.page, env); if (r === false) { ok = false; why = 'check returned false'; } }
    catch (e) { ok = false; why = e.message.split('\n')[0]; }
    await env.page.waitForTimeout(250);
    const pic = `${String(i).padStart(2, '0')}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.png`;
    await env.page.screenshot({ path: path.join(dir, pic), fullPage: !!suite.fullPage });
    if (!ok) fails++;
    lines.push(`| ${i} | ${name} | ${ok ? 'Pass' : 'FAIL: ' + why.replace(/\|/g, '/')} | ${s}/${pic} |`);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${s} ${i}. ${name}${why ? ' — ' + why : ''}`);
  }
  if (env.errors.length) { fails++; lines.push('', `Page errors: ${env.errors.slice(0, 5).join(' / ')}`); console.log('FAIL page errors:', env.errors); }
  lines.push('', `Saves made (in memory): ${env.saves.length}`, '');
  await env.ctx.close();
}
await browser.close();
lines.push(fails ? `**${fails} failed**` : '**All passed**');
fs.writeFileSync(path.join(outDir, 'report.md'), lines.join('\n') + '\n');
console.log(fails ? `${fails} failed` : 'all passed', '→', path.join(outDir, 'report.md'));
process.exit(fails ? 1 : 0);
