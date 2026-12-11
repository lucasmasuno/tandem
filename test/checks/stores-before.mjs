// During the move: the Hachi repo holds a copy but is not switched on yet (no meta.stores). Main stays the truth:
// its copy wins on screen and every save still goes to main, so nothing lands in a repo the runners don't use yet.
import fs from 'node:fs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const HACHI = 'hachi-org/tandem-hachi';
const all = JSON.parse(fs.readFileSync(new URL('../fixture/board.json', import.meta.url)));
const copy = structuredClone({ meta: {}, tasks: Object.fromEntries(Object.entries(all.tasks).filter(([, t]) => t.board === 'hachi')), notes: {} });
copy.tasks['t-todo1'].title = 'Stale copy title';
export default {
  title: 'Two repos before switch-on: main wins, saves go to main',
  open: { board: 'hachi', repos: { [HACHI]: copy } },
  steps: [
    ['Main copy shows over the Hachi copy', async p => {
      const t = await p.innerText('.row[data-id="t-todo1"]');
      expect(/Sample urgent task/.test(t) && !/Stale/.test(t), 'shown: ' + t);
    }],
    ['A Hachi edit saves to main only', async (p, env) => {
      await p.click('[data-tick="t-todo1"]'); await p.waitForTimeout(800);
      expect(env.puts.length === 1 && env.puts[0] === 'lucasmasuno/tasks', 'PUTs: ' + env.puts.join(', '));
      expect(env.board().tasks['t-todo1'].status === 'done', 'not saved in main');
      await p.reload(); await p.waitForFunction(() => /Synced/.test(document.querySelector('#sync')?.textContent || ''));
      expect(!(await p.isVisible('.row[data-id="t-todo1"]:not(.isdone)')), 'after a reload the edit looks undone (stale Hachi copy won)');
    }],
  ],
};
