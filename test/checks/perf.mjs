// Speed on a mid-range phone: 4x slower CPU, "fast 3G/slow 4G" network (1.6 Mbps, 150 ms), cold load of the real page
// with sample data. Budgets: largest paint < 2.5 s, layout shift < 0.1, no main-thread task over 200 ms, page < 300 KB.
import fs from 'node:fs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Speed (phone, slow network, 4x CPU)',
  open: { board: 'hachi' },
  steps: [
    ['Cold load stays within budget', async p => {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.addInitScript(() => {
        window.__m = { lcp: 0, cls: 0, long: 0 };
        new PerformanceObserver(l => { for (const e of l.getEntries()) __m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) __m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver(l => { for (const e of l.getEntries()) __m.long = Math.max(__m.long, e.duration); }).observe({ type: 'longtask', buffered: true });
      });
      await p.reload(); await p.waitForFunction(() => /Synced/.test(document.querySelector('#sync')?.textContent || ''));
      await p.waitForTimeout(1500);
      const m = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0];
        return { ...__m, dcl: n.domContentLoadedEventEnd, bytes: n.transferSize || n.encodedBodySize, html: n.encodedBodySize }; });
      fs.writeFileSync(new URL('../out/perf.json', import.meta.url), JSON.stringify(m, null, 1));
      console.log('perf', JSON.stringify(m));
      expect(m.lcp < 2500, `largest paint ${Math.round(m.lcp)} ms`);
      expect(m.cls < 0.1, `layout shift ${m.cls.toFixed(3)}`);
      expect(m.long < 200, `longest task ${Math.round(m.long)} ms`);
      expect(m.html < 300e3, `page ${Math.round(m.html / 1024)} KB`);
    }],
  ],
};
