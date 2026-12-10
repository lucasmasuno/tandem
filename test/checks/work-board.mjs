// The Work board: shown only while the work Mac's local helper answers (Claude open there); its data comes from
// the helper (work GitHub account), never from the personal board file. The helper is faked here in memory.
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const HELPER = 'http://127.0.0.1:48761';
let work = { tasks: {}, notes: {} }, sha = 'w-0', n = 0;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, OPTIONS', 'access-control-allow-headers': 'content-type, if-none-match' };
async function helper(route) {
  const r = route.request(), u = new URL(r.url());
  const json = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  if (u.pathname === '/health') return json({ online: true });
  if (u.pathname === '/board' && r.method() === 'GET') return json({ sha, content: Buffer.from(JSON.stringify(work)).toString('base64') });
  if (u.pathname === '/board' && r.method() === 'PUT') {
    const b = r.postDataJSON(); if (b.sha !== sha) return json({ message: 'conflict' }, 409);
    work = JSON.parse(Buffer.from(b.content, 'base64').toString('utf8')); sha = 'w-' + (++n); return json({ content: { sha } });
  }
  return json({ message: 'Not Found' }, 404);
}
const workBtn = '#seg button[data-b="work"]';
export default {
  title: 'Work board: only while the work Mac helper answers',
  open: { board: 'personal' },
  steps: [
    ['Work is hidden when the helper is not running', async p => {
      await p.waitForTimeout(2000);
      expect(!(await p.isVisible(workBtn)), 'Work tab shows without a helper');
    }],
    ['Work shows once the helper answers; three tabs fit', async (p, env) => {
      await env.ctx.route(HELPER + '/**', helper);
      await p.reload(); await p.waitForSelector(workBtn, { state: 'visible', timeout: 5000 });
      const tabs = await p.$$eval('#seg button', b => b.map(x => ({ t: x.dataset.b, r: x.getBoundingClientRect() })));
      expect(tabs.map(x => x.t).join() === 'personal,hachi,work', 'tabs: ' + tabs.map(x => x.t).join());
      expect(new Set(tabs.map(x => Math.round(x.r.top))).size === 1, 'tabs wrap onto two lines');
      expect(tabs.every(x => x.r.right <= 390), 'a tab is cut off');
    }],
    ['Work loads its own data, not the personal file', async p => {
      await p.click(workBtn);
      await p.waitForFunction(() => /work GitHub/.test(document.querySelector('#sync')?.textContent || ''));
      const text = await p.innerText('main, body');
      expect(!/Sample personal task|\[Demo/.test(text), 'personal or Hachi tasks show on Work');
    }],
    ['A task added on Work is saved through the helper only', async (p, env) => {
      const before = env.saves.length;
      await p.fill('#addin', 'First work task'); await p.press('#addin', 'Enter');
      await p.waitForFunction(() => /First work task/.test(document.querySelector('#groups')?.innerText || ''));
      await p.waitForTimeout(1500);
      const t = Object.values(work.tasks).find(x => x.title === 'First work task');
      expect(t && t.board === 'work', 'helper copy: ' + JSON.stringify(t));
      expect(env.saves.length === before, 'something was saved to the personal board file');
      expect(!Object.values(env.board().tasks).some(x => x.title === 'First work task'), 'work task leaked into the personal file');
    }],
    ['When the helper stops, Work hides and the board goes back to Personal', async (p, env) => {
      await env.ctx.unroute(HELPER + '/**');
      await env.ctx.route(HELPER + '/**', r => r.abort('connectionrefused'));
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await p.waitForSelector(workBtn, { state: 'hidden', timeout: 5000 });
      expect(await p.getAttribute('#seg button[data-b="personal"]', 'aria-pressed') === 'true', 'Personal not selected');
      await p.waitForFunction(() => /Synced with GitHub/.test(document.querySelector('#sync')?.textContent || ''));
    }],
  ],
};
