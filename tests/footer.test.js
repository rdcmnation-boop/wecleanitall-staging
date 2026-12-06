// Footer ownership and branding wording (owner-approved 2026-12-06, pending attorney review of "division").
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const footer = (s) => {
  const m = s.match(/<footer class="site-foot">([\s\S]*?)<\/footer>/);
  assert.ok(m, 'page has a site footer');
  return m[1];
};

const EN_PAGES = ['index.html', 'contracts/index.html'];
const ES_PAGES = ['es/index.html', 'es/contracts/index.html'];

test('English footers carry the approved tagline, ownership line and login label', () => {
  for (const p of EN_PAGES) {
    const f = footer(read(p));
    assert.match(f, /<span>Commercial Robotic Cleaning &amp; Facility Automation<\/span>\n<span>A division of RDCM NATION, INC\.<\/span>/, p);
    assert.match(f, />Customer &amp; Provider Login</, p);
    assert.doesNotMatch(f, /registered fictitious name/, p);
  }
});

test('Spanish footers carry the approved tagline, ownership line and login label', () => {
  for (const p of ES_PAGES) {
    const f = footer(read(p));
    assert.match(f, /<span>Limpieza Robótica Comercial y Automatización de Instalaciones<\/span>\n<span>Una división de RDCM NATION, INC\.<\/span>/, p);
    assert.match(f, />Acceso de Clientes y Proveedores</, p);
    assert.doesNotMatch(f, /nombre ficticio registrado/, p);
  }
});
