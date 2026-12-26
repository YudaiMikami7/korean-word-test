/* トップの説明文(#home-about)や記事を読んでいる間は、問題を自動で始めない
 * 使い方: node smoke.about.test.js （約35秒。場面ごとに別の画面で同時に確かめる） */
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/');
const results = [];
function check(name, cond, note) { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${note ? ' (' + note + ')' : ''}`); }

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  /* daily=true: 今日の5問がまだ／false: 案内は済み（通常の問題の自動開始だけを見る） */
  async function open(daily) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.goto(FILE); await p.waitForTimeout(500);
    await p.evaluate(d => { localStorage.clear(); localStorage.setItem('kwt_coach_v1', '1'); if (!d) localStorage.setItem('kwt_d5auto_v1', d5Key(Date.now())); }, daily);
    await p.reload(); await p.waitForTimeout(1800);
    return p;
  }
  const started = p => p.evaluate(() => document.getElementById('s-quiz').classList.contains('on') || _counting);
  const splash = p => p.evaluate(() => !!document.querySelector('.d5auto'));
  const toAbout = p => p.evaluate(() => document.getElementById('home-about').scrollIntoView());
  const toTop = p => p.evaluate(() => window.scrollTo(0, 0));
  const setHidden = (p, v) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);

  await Promise.all([
    (async () => { const p = await open(false); await p.waitForTimeout(24000); check('ホームで何もしなければ、通常の問題は今までどおり始まる', await started(p)); })(),
    (async () => { const p = await open(true); check('今日の5問の案内は今までどおり出る', await splash(p)); await p.waitForTimeout(12000); check('ホームのままなら、今日の5問は今までどおり始まる', await started(p)); })(),
    (async () => {
      const p = await open(false); await toAbout(p); await p.waitForTimeout(25000);
      check('説明文を読んでいる間は、通常の問題が始まらない', !(await started(p)) && await p.evaluate(() => scrollY > 300));
    })(),
    (async () => {
      const p = await open(true); await toAbout(p); await p.waitForTimeout(12000);
      check('案内の途中で説明文へ動いたら、今日の5問は始まらない', !(await started(p)));
      check('説明文に案内がかぶさらない', !(await splash(p)));
      await toTop(p); await p.waitForTimeout(2000);
      check('ホームへ戻ると、今日の5問の案内が出なおす', await splash(p));
    })(),
    (async () => {
      const p = await open(true); await setHidden(p, true); await p.waitForTimeout(12000);
      check('記事を別のタブで開いている間は、今日の5問が始まらない', !(await started(p)));
      await setHidden(p, false); await p.waitForTimeout(2000);
      check('元のタブに戻ると、今日の5問の案内が出なおす', await splash(p));
    })(),
    (async () => {
      const p = await open(false); await toAbout(p); await p.click('#home-about a[href="about.html"]'); await p.waitForTimeout(500);
      check('記事のページに出題のしくみは無い', await p.evaluate(() => typeof startTest === 'undefined' && !document.getElementById('s-quiz')));
      await p.goBack(); await p.waitForTimeout(24000);
      const y = await p.evaluate(() => scrollY);
      check('記事から「戻る」で説明文へ帰っても始まらない', !(await started(p)) && y > 300, '位置' + Math.round(y));
    })(),
  ]);
  check('エラーなし', errors.length === 0, errors[0]);
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
