// Measures how long a phone on slow 4G waits for the village. See docs/performance.md.
// Needs `npm i --no-save puppeteer-core`, a built game served at URL (`npm run build && npm run preview`),
// and Chrome at CHROME.
import puppeteer from 'puppeteer-core';

const URL_ = process.env.URL ?? 'http://localhost:4173';
const CHROME = process.env.CHROME ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
});
await page.evaluateOnNewDocument(() => {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (entry.name === 'first-paint') window.__firstPaint = entry.startTime;
  }).observe({ type: 'paint', buffered: true });
  // The village is drawn when the loading screen hides.
  new MutationObserver(() => {
    const loading = document.getElementById('loading');
    if (loading?.hidden && !window.__village) window.__village = performance.now();
  }).observe(document, { childList: true, subtree: true, attributes: true });
});
let bytes = 0;
let requests = 0;
cdp.on('Network.requestWillBeSent', () => requests++);
cdp.on('Network.loadingFinished', (event) => (bytes += event.encodedDataLength));

await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__village', { timeout: 300000 });
const marks = await page.evaluate(() => ({ firstPaint: window.__firstPaint, villageDrawn: window.__village }));
console.log(JSON.stringify({
  firstPaintMs: Math.round(marks.firstPaint),
  villageDrawnMs: Math.round(marks.villageDrawn),
  kbBeforeVillage: Math.round(bytes / 1024),
  requestsBeforeVillage: requests,
}));
await browser.close();
