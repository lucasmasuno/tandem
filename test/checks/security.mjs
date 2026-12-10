// Injection: hostile text in a task title, notes, an assistant note and a result page must show as text, never run.
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const ran = p => p.evaluate(() => window.__xss);
export default {
  title: 'Security: hostile content is shown as text',
  open: { board: 'hachi' },
  steps: [
    ['Board list and notes', async p => { expect(await ran(p) === undefined, 'script ran: ' + await ran(p)); expect(await p.locator('text=Hostile title').count() > 0, 'hostile task not shown'); }],
    ['Task sheet', async p => { await p.locator('.row[data-id="t-xss"]').dispatchEvent('click'); await p.waitForTimeout(400); expect(await ran(p) === undefined, 'script ran: ' + await ran(p)); await p.keyboard.press('Escape'); }],
    ['Result page', async p => {
      await p.click('#view [data-vw=projects]'); await p.click('[data-res="p-demo"]'); await p.waitForSelector('#rsDoc table');
      await p.locator('#rsDoc a').first().click({ trial: true }).catch(() => {});
      const hrefs = await p.$$eval('#rsDoc a', a => a.map(x => x.getAttribute('href') || ''));
      expect(await ran(p) === undefined, 'script ran: ' + await ran(p));
      expect(!hrefs.some(h => /^javascript:/i.test(h)), 'javascript: link rendered');
    }],
  ],
};
