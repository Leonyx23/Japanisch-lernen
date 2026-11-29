// Zufalls-Klicktest: klickt in mehreren Fenstergrößen und Farbschemata tausendfach auf zufällige Knöpfe
// und meldet JS-Fehler, „undefined“/„NaN“ im Text, horizontales Scrollen und hängende Zustände.
// Aufruf: npm run test:zufall
const { chromium } = require("playwright");
const path = require("path");
// Standard: die lokale index.html. Mit APP_URL=https://… läuft dieselbe Prüfung gegen die veröffentlichte Seite.
const URL = process.env.APP_URL || "file://" + path.join(__dirname, "..", "index.html");
const LAUNCH = /^https?:/.test(URL) && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {};

(async () => {
  const browser = await chromium.launch(LAUNCH);
  const issues = new Set();
  for (const [seed, width, scheme] of [[1, 390, "light"], [2, 1200, "dark"], [3, 390, "dark"], [4, 800, "light"], [5, 390, "light"], [6, 390, "light"]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => issues.add(width + "px JS: " + e.message));
    await page.route(/fonts\.g/, (r) => r.abort());
    await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; });
    await page.goto(URL);
    const found = await page.evaluate((seed) => {
      let r = seed * 9973;
      const rnd = (n) => { r = (r * 1103515245 + 12345) % 2147483648; return r % n; };
      const out = [];
      const visible = (e) => { const rc = e.getBoundingClientRect(); return rc.width > 0 && rc.height > 0 && !e.disabled; };
      for (let i = 0; i < 4000; i++) {
        let btns = [...document.querySelectorAll("button")].filter(visible);
        const sheet = document.getElementById("kanjiSheet");
        if (!sheet.hidden) btns = btns.filter((x) => sheet.contains(x));
        if (!btns.length) { out.push("keine Knöpfe"); break; }
        // Hauptknöpfe bevorzugen, damit Abläufe auch zu Ende laufen
        const main = btns.filter((x) => /startQuiz|startWords|wordReveal|wordYes|wordNo|nextQ|choice-|card|nextCard|kpart|kanjiBack|kSelf|tab-|step-|restartQuiz|goNext/.test(x.id) || x.dataset.kanji || x.dataset.kcomp);
        const pool = rnd(3) && main.length ? main : btns;
        const bt = pool[rnd(pool.length)];
        if (bt.id === "confirmYes" && rnd(10) > 0) continue;
        bt.click();
        if (rnd(40) === 0) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        if (rnd(80) === 0) { const s = document.getElementById("wlSearch"); if (s) { s.value = ["gakko", "Haus", "たべ", "x", "  ", "水"][rnd(6)]; s.dispatchEvent(new Event("input", { bubbles: true })); } }
        if (i % 25 === 0) {
          // „null“ allein ist kein Fehler: es ist das deutsche Wort für ゼロ
          const m = document.body.innerText.match(/.{0,30}\b(undefined|NaN)\b.{0,30}|\[object.{0,20}/);
          if (m) out.push("Text: " + m[0]);
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push("horizontales Scrollen");
          const sh = document.querySelector(".ksheet");
          if (sh && sh.scrollWidth > sh.clientWidth + 1) out.push("Kanji-Fenster zu breit: " + document.getElementById("kTitle").textContent);
          if (sheet.hidden && document.body.classList.contains("noscroll")) out.push("Scroll-Sperre hängt");
        }
      }
      return [...new Set(out)];
    }, seed);
    found.forEach((x) => issues.add(width + "px: " + x));
    await ctx.close();
  }
  await browser.close();
  if (issues.size) { console.log([...issues].join("\n")); process.exit(1); }
  console.log("Zufalls-Klicktest: keine Auffälligkeiten (6 × 4.000 Klicks)");
})();
