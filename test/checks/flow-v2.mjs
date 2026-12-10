// Flow v2 phone checks (projects/dev-flow-trial/UAT.md 1-4), run on sample data.
const asks = p => p.$$eval('#asks .ask:not(.leaving)', s => s.map(x => x.innerText));
// wait up to 3 s for a condition (cards animate out before they leave the list)
const until = async (f, msg) => { for (let i = 0; i < 30; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error(msg); };
const steerCount = p => p.$eval('#view [data-vw=steering]', b => (b.querySelector('.badge')?.textContent || '0').trim());
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Flow v2: questions, Steering, results',
  open: { board: 'hachi' },
  steps: [
    ['Questions show with chips and context', async p => {
      const a = await asks(p); expect(a.length === 2, `expected 2 questions, saw ${a.length}`);
      expect(await p.locator('#asks .chips.meta').first().isVisible(), 'role/size/door chips missing');
      expect(await p.locator('#asks .ctx').first().isVisible(), 'context line missing');
    }],
    ['1-tap answer removes the question', async p => {
      await p.click('[data-task="q-a"][data-opt="Compact"]');
      await until(async () => { const a = await asks(p); return a.length === 1 && !a[0].includes('layout'); }, 'answered question still in the list');
    }],
    ['Flag parks it on Steering', async p => {
      await p.click('[data-flag="q-b"]'); await p.waitForTimeout(400);
      expect((await asks(p)).length === 0, 'flagged question still in the list');
      expect(await steerCount(p) === '1', 'Steering count is not 1');
    }],
    ['Steering shows the parked question', async p => {
      await p.click('#view [data-vw=steering]'); await p.waitForTimeout(300);
      expect(await p.locator('#projects .steer').count() === 1, 'no card on Steering');
    }],
    ['Return to owner puts it back', async p => {
      await p.click('[data-ret="q-b"]'); await p.waitForTimeout(400);
      await p.click('#view [data-vw=list]'); await p.waitForTimeout(300);
      expect((await asks(p)).length === 1, 'returned question not back in the list');
    }],
    ['Answer from Steering closes it', async p => {
      await p.click('[data-flag="q-b"]'); await p.waitForTimeout(300);
      await p.click('#view [data-vw=steering]'); await p.waitForTimeout(300);
      await p.click('#projects [data-task="q-b"][data-opt="Quiet hours"]');
      await until(async () => await steerCount(p) === '0', 'Steering count did not go to 0');
    }],
    ['Saved answers reach the board data', async (p, env) => {
      const t = env.board().tasks;
      expect(t['q-a'].decision === 'Compact' && t['q-b'].decision === 'Quiet hours', 'decisions not saved');
    }],
    ['Result page shows the decisions table', async p => {
      await p.click('#view [data-vw=projects]'); await p.waitForTimeout(300);
      await p.click('[data-res="p-demo"]'); await p.waitForSelector('#rsDoc table', { timeout: 4000 });
      const txt = await p.$eval('#rsDoc table', t => t.innerText);
      expect(/D1/.test(txt) && /D2/.test(txt), 'table rows missing');
    }],
  ],
};
