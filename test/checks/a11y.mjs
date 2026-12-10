// Accessibility (axe-core, WCAG 2.2 A/AA) on the board, a question card, Steering and the task sheet.
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';
const found = [];
async function scan(p, where) {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  for (const v of r.violations) found.push({ where, id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') });
  fs.mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL('../out/a11y.json', import.meta.url), JSON.stringify(found, null, 1));
  const bad = r.violations.filter(v => ['serious', 'critical'].includes(v.impact));
  if (bad.length) throw new Error(bad.map(v => `${v.id} (${v.impact}, ${v.nodes.length}×)`).join('; '));
}
export default {
  title: 'Accessibility (axe, WCAG 2.2 AA)',
  open: { board: 'hachi' },
  fullPage: true,
  steps: [
    ['Board list', p => scan(p, 'list')],
    ['Steering view', async p => { await p.click('#view [data-vw=steering]'); await p.waitForTimeout(300); await scan(p, 'steering'); await p.click('#view [data-vw=list]'); }],
    ['Task sheet', async p => { await p.locator('.row[data-id="t-todo2"]').dispatchEvent('click'); await p.waitForTimeout(400); await scan(p, 'sheet'); }],
  ],
};
