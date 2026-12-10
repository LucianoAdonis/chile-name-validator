#!/usr/bin/env node
// One small static page per rubro (site/rubro/<id>/), so a search like "nombre para
// mi cafetería" can land on a page about that rubro, plus the sitemap that lists them.
// The pages are generated from site/js/core/categories.js and committed:
//   node scripts/seo/pages.mjs           # write them
//   node scripts/seo/pages.mjs --check   # fail if they are out of date (run by npm test)
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CATEGORIES, mainClasses } from '../../site/js/core/categories.js';

const SITE = 'https://nombre.neorgon.org';
const root = new URL('../../site/', import.meta.url).pathname;
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="13.5" cy="13.5" r="9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M20.3 20.3l7 7" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M9.3 13.8l3 3 5.4-6" fill="none" stroke="var(--check)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function page(c) {
  const main = mainClasses(c);
  const rest = c.nice.filter((n) => !main.includes(n));
  const url = `${SITE}/rubro/${c.id}/`;
  const title = `Nombre para ${lower(c.short)} en Chile: revisa marca, empresa y dominio`;
  const description = `Antes de elegir el nombre de tu negocio de ${lower(c.label)}, revisa si ya hay una marca en INAPI, una empresa en el SII o un dominio .cl parecidos. Gratis.`;
  const others = CATEGORIES.filter((o) => o.id !== c.id)
    .map((o) => `<li><a href="../${o.id}/">${esc(o.short)}</a></li>`)
    .join('');
  return `<!doctype html>
<html lang="es-CL">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#1b2f5e">
  <meta name="referrer" content="strict-origin">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="es_CL">
  <meta property="og:site_name" content="Valida tu nombre">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE}/img/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/img/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
  <link rel="stylesheet" href="/css/style.css">
  <script type="module" src="/js/analytics.js"></script>
</head>
<body class="rubro-page">
  <header class="hero hero-slim">
    <nav class="topbar">
      <a class="brand" href="/" aria-label="Valida tu nombre, inicio">${LOGO}<span>Valida tu nombre</span></a>
    </nav>
  </header>
  <main class="article">
    <p class="crumb"><a href="/">Inicio</a> / ${esc(c.short)}</p>
    <h1>Valida el nombre de tu negocio: ${esc(lower(c.label))}</h1>
    <p class="lead">Antes de imprimir el logo o abrir el Instagram, revisa que nadie más tenga ese nombre en tu rubro. Toma un minuto y es gratis.</p>
    <p><a class="go" href="/?c=${c.id}">Revisar un nombre de ${esc(lower(c.short))}</a></p>

    <h2>Qué revisamos en este rubro</h2>
    <ul>
      <li><strong>Marcas en INAPI</strong> en la clase Niza ${main.join(', ')}${rest.length ? ` y también ${rest.join(', ')}` : ''}. Una marca vigente casi igual en esas clases hace que INAPI rechace la tuya.</li>
      <li><strong>Empresas en el SII</strong> con actividades de este rubro, por nombre parecido, aunque se escriba distinto o suene igual.</li>
      <li><strong>Dominios</strong>: el .cl directo en NIC Chile, y .com, .io y otros en el registro de cada uno.</li>
      <li><strong>Redes</strong>: enlaces listos para ver si tu @ está libre.</li>
    </ul>

    <h2>Cómo asegurarlo</h2>
    <ol>
      <li>Inscribe el dominio .cl en NIC Chile: se lo queda quien llega primero.</li>
      <li>Pide la marca en INAPI: 1 UTM por clase al presentar la solicitud, en línea.</li>
      <li>Crea la empresa en Empresa en un Día, gratis. El nombre de la empresa no te da la marca.</li>
      <li>Reserva las redes aunque las publiques después.</li>
      <li>Si INAPI aprueba la marca, unos meses después pagas 2 UTM por clase. Dura 10 años.</li>
    </ol>
    <p class="hint">Revisión orientativa con datos públicos, no asesoría legal.</p>

    <h2>Otros rubros</h2>
    <ul class="rubro-index">${others}</ul>
  </main>
  <footer class="site-footer">
    <p>Datos abiertos de INAPI, el SII y NIC Chile. <a href="/">Valida tu nombre</a>.</p>
  </footer>
</body>
</html>
`;
}

function sitemap() {
  const urls = [`${SITE}/`, ...CATEGORIES.map((c) => `${SITE}/rubro/${c.id}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><changefreq>monthly</changefreq></url>`).join('\n')}
</urlset>
`;
}

const files = new Map([[path.join(root, 'sitemap.xml'), sitemap()], ...CATEGORIES.map((c) => [path.join(root, 'rubro', c.id, 'index.html'), page(c)])]);

if (process.argv.includes('--check')) {
  const stale = [];
  for (const [file, body] of files) {
    const now = await readFile(file, 'utf8').catch(() => '');
    if (now !== body) stale.push(path.relative(root, file));
  }
  if (stale.length) {
    console.error(`Out of date: ${stale.join(', ')}. Run: npm run seo`);
    process.exit(1);
  }
} else {
  await rm(path.join(root, 'rubro'), { recursive: true, force: true });
  for (const [file, body] of files) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }
  console.error(`${files.size} files written`);
}
