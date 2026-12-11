// Two repos after the Hachi move is switched on (meta.stores): both boards show, each card saves to its own repo.
// (Hachi repo missing = every other suite: they run with only the main repo and must look exactly as before.)
import fs from 'node:fs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const HACHI = 'hachi-org/tandem-hachi', MAIN = 'lucasmasuno/tasks';
const all = JSON.parse(fs.readFileSync(new URL('../fixture/board.json', import.meta.url)));
const part = b => Object.fromEntries(Object.entries(all.tasks).filter(([, t]) => (t.board || 'personal') === b));
const main = { meta: { ...all.meta, stores: ['hachi'] }, tasks: part('personal'), notes: {} };
const hachi = { meta: {}, tasks: part('hachi'), notes: all.notes };
export default {
  title: 'Two repos (switched on): each board saves to its own repo',
  open: { board: 'hachi', main, repos: { [HACHI]: hachi } },
  steps: [
    ['Hachi cards come from the Hachi repo', async p => {
      expect(await p.isVisible('.row[data-id="t-todo1"]'), 'Hachi task missing');
      expect(await p.isVisible('#seg button[data-b="personal"]'), 'Personal tab hidden');
    }],
    ['Ticking a Hachi card saves only to the Hachi repo', async (p, env) => {
      await p.click('[data-tick="t-todo1"]'); await p.waitForFunction(() => !document.querySelector('#toast.show') || true);
      await p.waitForTimeout(800);
      expect(env.puts.length === 1 && env.puts[0] === HACHI, 'PUTs: ' + env.puts.join(', '));
      expect(env.board(HACHI).tasks['t-todo1'].status === 'done', 'not saved in the Hachi repo');
      expect(!env.board(MAIN).tasks['t-todo1'], 'Hachi card written into the main repo');
    }],
    ['Ticking a personal card saves only to the main repo', async (p, env) => {
      await p.click('#seg button[data-b="personal"]'); await p.waitForSelector('.row[data-id="t-personal"]');
      await p.click('[data-tick="t-personal"]'); await p.waitForTimeout(800);
      expect(env.puts.length === 2 && env.puts[1] === MAIN, 'PUTs: ' + env.puts.join(', '));
      expect(env.board(MAIN).tasks['t-personal'].status === 'done', 'not saved in main');
    }],
    ['Project result page is read from the Hachi repo', async (p, env) => {
      await p.click('#seg button[data-b="hachi"]'); await p.click('#view button[data-vw="projects"]').catch(() => {});
      await p.evaluate(() => document.querySelector('[data-res]')?.click()); await p.waitForTimeout(800);
      const r = env.reqs.filter(x => /RESULT\.md$/.test(x.path));
      expect(r.length && r.every(x => x.repo === HACHI), 'RESULT.md read from: ' + r.map(x => x.repo).join(', '));
    }],
  ],
};
