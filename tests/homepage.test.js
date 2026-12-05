// Commercial homepage (/ and /es/): structure, links, language parity, 24-hour times and routing safety.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const EN = read('index.html');
const ES = read('es/index.html');
const all = (re, s) => [...s.matchAll(re)].map((m) => m[1]);

test('both pages declare their language and link to each other (hreflang + switch)', () => {
  assert.match(EN, /<html lang="en"/);
  assert.match(ES, /<html lang="es"/);
  for (const s of [EN, ES]) {
    assert.match(s, /hreflang="en" href="https:\/\/www\.wecleanitallfl\.com\/"/);
    assert.match(s, /hreflang="es" href="https:\/\/www\.wecleanitallfl\.com\/es\/"/);
  }
  assert.match(EN, /href="\/es\/" hreflang="es"/);
  assert.match(ES, /href="\/" hreflang="en"/);
});

test('English and Spanish pages have the same sections, anchors, links and form fields', () => {
  const ids = (s) => all(/\sid="([^"]+)"/g, s);
  const names = (s) => all(/\sname="([^"]+)"/g, s).filter((n) => !['viewport', 'referrer', 'description', 'theme-color', 'robots'].includes(n) && !n.startsWith('twitter:'));
  const hrefs = (s) => all(/<a [^>]*href="([^"]+)"/g, s).map((h) => h.replace(/^\/es\//, '/').replace(/subject=.*/, 'subject='));
  assert.deepEqual(ids(ES), ids(EN));
  assert.deepEqual(names(ES), names(EN));
  assert.deepEqual(hrefs(ES).filter((h) => h !== '/'), hrefs(EN).filter((h) => h !== '/es/' && h !== '/'));
  assert.equal(all(/<option>/g, ES).length, all(/<option>/g, EN).length);
});

test('every in-page link points at a section that exists', () => {
  for (const s of [EN, ES]) {
    const ids = new Set(all(/\sid="([^"]+)"/g, s));
    for (const h of all(/href="#([^"]+)"/g, s)) assert.ok(ids.has(h), 'missing #' + h);
  }
});

test('every local link and asset exists in the repository', () => {
  for (const s of [EN, ES]) {
    const refs = [...all(/(?:href|src)="(\/[^"#?]*)/g, s), ...all(/srcset="([^"]+)"/g, s).flatMap((v) => v.split(',').map((x) => x.trim().split(' ')[0]))];
    for (const r of refs) {
      const p = r.endsWith('/') ? r + 'index.html' : r;
      assert.ok(fs.existsSync(path.join(ROOT, p)), 'missing ' + r);
    }
  }
});

test('no 12-hour clock times (AM/PM) anywhere on the homepage', () => {
  for (const s of [EN, ES, read('home/site.js')]) {
    assert.doesNotMatch(s.replace(/<[^>]+>/g, ' '), /\b\d{1,2}(:\d{2})?\s?(am|pm|a\.m\.|p\.m\.)(?![a-z])/i);
  }
});

test('no residential wording on the commercial homepage', () => {
  for (const s of [EN, ES]) assert.doesNotMatch(s.replace(/<[^>]+>/g, ' '), /\b(residential|home cleaning|homes?|apartment|casa|hogar|apartamento|residencial)\b/i);
});

test('strict security policy: same-site scripts only, no inline scripts or inline styles', () => {
  for (const s of [EN, ES]) {
    const csp = s.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
    const inline = all(/<script(?![^>]*\bsrc=)([^>]*)>/g, s).filter((a) => !/application\/ld\+json/.test(a));
    assert.deepEqual(inline, []);
    assert.doesNotMatch(s, /\sstyle="/);
    assert.doesNotMatch(s, /\son[a-z]+="/i);
  }
});

test('the site-assessment form does not send data anywhere except the visitor\'s own email app', () => {
  const js = read('home/site.js');
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|sendBeacon|supabase/i);
  assert.match(js, /mailto:/);
  for (const s of [EN, ES]) assert.doesNotMatch(s, /<form[^>]*\saction=/);
});

test('JSON-LD is valid and commercial only', () => {
  for (const s of [EN, ES]) {
    const ld = JSON.parse(s.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@type'], 'ProfessionalService');
    assert.equal(ld.telephone, '+1-954-320-9303');
    assert.doesNotMatch(JSON.stringify(ld), /residential|residencial/i);
  }
});

test('sign-in links that still point at / are forwarded to the app at /app/', () => {
  const src = read('home/route.js');
  const run = (hash, search) => {
    let replaced = null;
    const cls = new Set(['no-js']);
    const window = {}; window.top = window; window.self = window;
    const ctx = { window, location: { hash, search, href: 'https://x/', replace: (u) => { replaced = u; } },
      document: { documentElement: { classList: { remove: (c) => cls.delete(c), add: (c) => cls.add(c) }, style: {} } } };
    new Function('window', 'location', 'document', src)(ctx.window, ctx.location, ctx.document);
    return { replaced, cls };
  };
  assert.equal(run('#access_token=a&refresh_token=b&type=recovery', '').replaced, '/app/#access_token=a&refresh_token=b&type=recovery');
  assert.equal(run('#error=access_denied&error_description=x', '').replaced, '/app/#error=access_denied&error_description=x');
  assert.equal(run('', '?code=abc').replaced, '/app/?code=abc');
  const plain = run('#assess', '');
  assert.equal(plain.replaced, null);
  assert.ok(plain.cls.has('js') && !plain.cls.has('no-js'));
});

test('app moved to /app/: shell, worker scope, manifest and old-page cleanup are consistent', () => {
  const shell = read('app/index.html');
  assert.match(shell, /<script src="\/app\/app\.js\?v=/);
  assert.match(shell, /rel="canonical" href="https:\/\/www\.wecleanitallfl\.com\/app\/"/);
  const app = read('app/app.js');
  assert.match(app, /serviceWorker\.register\("\/app\/sw\.js", \{ scope: "\/app\/" \}\)/);
  assert.match(app, /class="brand" href="\/app\/"/);
  const m = JSON.parse(read('app/manifest.webmanifest'));
  assert.equal(m.start_url, '/app/'); assert.equal(m.scope, '/app/'); assert.equal(m.lang, 'en');
  assert.match(read('app/sw.js'), /caches\.match\("\/app\/"\)/);
  assert.match(read('sw.js'), /registration\.unregister\(\)/);
  assert.match(read('app/config.js'), /APP_URL: "https:\/\/[a-z.]+\/app\/"/);
  assert.match(read('comercial/index.html'), /url=\//);
});

// ── copy-inquiry fallback (staging, 2026-12-05) ──
test('copy-inquiry panel exists on both pages, starts hidden, and says copying does not send', () => {
  for (const [s, notSent, copyLabel] of [[EN, /Copying does not send your inquiry/, />Copy inquiry</], [ES, /Copiar no envía tu solicitud/, />Copiar solicitud</]]) {
    const panel = s.match(/<div class="form-copy" id="assess-copy" hidden>([\s\S]*?)<\/div>/);
    assert.ok(panel, 'panel missing or not hidden by default');
    assert.match(panel[1], /href="tel:\+19543209303">\(954\) 320-9303</);
    assert.match(panel[1], /href="mailto:wecleanitallfl@gmail\.com"/);
    assert.match(panel[1], /<textarea id="assess-copy-text" readonly/);
    assert.match(panel[1], copyLabel);
    assert.match(panel[1], notSent);
    assert.ok(s.indexOf('id="assess-copy"') > s.indexOf('<form id="assess-form"') && s.indexOf('id="assess-copy"') < s.indexOf('</form>'), 'panel must sit inside the form');
  }
});

// Minimal fake DOM to run home/site.js without a browser.
function runForm({ lang = 'en', values = {}, clipboard = 'ok', execCommand = true } = {}) {
  const src = read('home/site.js');
  const mk = (extra = {}) => {
    const attrs = {};
    return Object.assign({ value: '', hidden: false, textContent: '', className: '', focused: false, selected: false,
      setAttribute(k, v) { attrs[k] = v; }, getAttribute(k) { return attrs[k] ?? null; }, removeAttribute(k) { delete attrs[k]; },
      focus() { this.focused = true; }, select() { this.selected = true; }, listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; } }, extra);
  };
  const labels = { business: 'Business name', name: 'Your name', email: 'Email', phone: 'Phone', address: 'Property address',
    city: 'City', facility: 'Facility type', area: 'Approx. indoor floor area', floor: 'Main floor type', nights: 'Preferred cleaning nights' };
  const defaults = { city: 'Sunrise', facility: 'Warehouse / distribution', floor: 'Sealed concrete' };
  const fields = {};
  for (const [k, l] of Object.entries(labels)) { fields[k] = mk({ value: values[k] ?? defaults[k] ?? '' }); fields[k].setAttribute('data-label', l); }
  const msg = mk(), copyMsg = mk();
  const form = mk({ elements: fields, website: mk(), querySelector: (q) => (q === '.form-msg' ? msg : null) });
  Object.assign(form, fields);
  const box = mk({ hidden: true, querySelector: (q) => (q === '.form-copy-msg' ? copyMsg : null) });
  const text = mk(), btn = mk();
  const byId = { 'assess-form': form, 'assess-copy': box, 'assess-copy-text': text, 'assess-copy-btn': btn };
  let execCalls = 0;
  const document = { documentElement: { lang }, querySelector: () => null, getElementById: (id) => byId[id] || null,
    addEventListener() {}, execCommand: () => { execCalls++; return execCommand; } };
  const written = [];
  const navigator = clipboard === 'none' ? {} : { clipboard: { writeText: (t) => { written.push(t); return clipboard === 'ok' ? Promise.resolve() : Promise.reject(new Error('denied')); } } };
  const window = { location: { href: '' } };
  const realNow = Date.now; Date.now = () => 0;
  try { new Function('window', 'document', 'navigator', src)(window, document, navigator); } finally { Date.now = realNow; }
  const submit = () => { const n = Date.now; Date.now = () => 10000; try { form.listeners.submit({ preventDefault() {} }); } finally { Date.now = n; } };
  return { submit, box, text, btn, copyMsg, msg, window, written, execCalls: () => execCalls };
}

const VALID = { business: 'Acme Logistics', name: 'Ana Perez', email: 'ana@acme.com', address: '100 Test St' };

test('valid submission always shows the filled-in inquiry and still opens the email app', () => {
  const r = runForm({ values: VALID });
  r.submit();
  assert.equal(r.box.hidden, false);
  assert.match(r.text.value, /^To: wecleanitallfl@gmail\.com\nSubject: Site assessment request: Acme Logistics \(Sunrise\)\n\n/);
  assert.match(r.text.value, /Business name: Acme Logistics/);
  assert.match(r.text.value, /Email: ana@acme\.com/);
  assert.match(r.window.location.href, /^mailto:wecleanitallfl@gmail\.com\?subject=/);
  assert.match(r.msg.textContent, /copy your inquiry below/);
});

test('invalid submission keeps the copy panel hidden and does not open the email app', () => {
  const r = runForm({ values: { business: 'Acme' } });
  r.submit();
  assert.equal(r.box.hidden, true);
  assert.equal(r.window.location.href, '');
});

test('Copy inquiry copies exactly the inquiry text and says it has not been sent', async () => {
  const r = runForm({ values: VALID });
  r.submit();
  r.btn.listeners.click();
  await new Promise((res) => setImmediate(res));
  assert.deepEqual(r.written, [r.text.value]);
  assert.match(r.copyMsg.textContent, /has not been sent yet/);
});

test('copy falls back to selecting the text when the clipboard is unavailable or blocked', async () => {
  const none = runForm({ values: VALID, clipboard: 'none' });
  none.submit(); none.btn.listeners.click();
  assert.equal(none.execCalls(), 1);
  assert.match(none.copyMsg.textContent, /Copied/);
  const blocked = runForm({ values: VALID, clipboard: 'reject', execCommand: false });
  blocked.submit(); blocked.btn.listeners.click();
  await new Promise((res) => setImmediate(res));
  assert.equal(blocked.text.selected, true);
  assert.match(blocked.copyMsg.textContent, /couldn't copy automatically/);
});

test('Spanish page uses Spanish inquiry text and messages', async () => {
  const r = runForm({ lang: 'es', values: VALID });
  r.submit();
  assert.match(r.text.value, /^Para: wecleanitallfl@gmail\.com\nAsunto: Solicitud de evaluación del sitio: /);
  r.btn.listeners.click();
  await new Promise((res) => setImmediate(res));
  assert.match(r.copyMsg.textContent, /todavía no se ha enviado/);
});
