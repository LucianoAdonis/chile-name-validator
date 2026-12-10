import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coreName, normalize, phonetic, searchKeys, significantWords } from '../site/js/core/normalize.js';
import { nameSimilarity } from '../site/js/core/similarity.js';
import { isLiveMark, rateCompany, rateMark, worst } from '../site/js/core/score.js';
import { activityInCategory, categoryById, CATEGORIES } from '../site/js/core/categories.js';
import { domainLabels, parseNicWhois, parseTlds } from '../worker/whois.js';
import { rdapBaseFor } from '../worker/rdap.js';

test('normalize strips accents, case, punctuation and dotted legal forms', () => {
  assert.equal(normalize('Café Tostado S.p.A.'), 'cafe tostado spa');
  assert.equal(normalize('  ÑANDÚ & Cía. '), 'nandu y cia');
  assert.equal(coreName('CAFE TOSTADO SPA'), 'cafe tostado');
  assert.equal(coreName('Valenzuela y Zuniga Ltda.'), 'valenzuela zuniga');
  assert.equal(coreName('SpA'), 'spa', 'a name made only of legal words is kept');
});

test('significant words drop stopwords and short words', () => {
  assert.deepEqual(significantWords('Comercial El Sol de Chile SpA'), ['sol']);
  assert.deepEqual(significantWords('Inversiones Kumelen Limitada'), ['kumelen']);
});

test('phonetic keys merge Spanish spellings that sound the same', () => {
  assert.equal(phonetic('Kafé'), phonetic('Café'));
  assert.equal(phonetic('Vaya'), phonetic('Balla'));
  assert.equal(phonetic('Quimera'), phonetic('Kimera'));
  assert.equal(phonetic('Zeta'), phonetic('Seta'));
  assert.equal(phonetic('Gente'), phonetic('Jente'));
  assert.notEqual(phonetic('Chile'), phonetic('Sile'));
  assert.equal(phonetic('Guerra'), 'gera');
});

test('search keys include each word and the whole name run together', () => {
  const keys = searchKeys('Café Tostado SpA');
  assert.ok(keys.includes(phonetic('cafe')));
  assert.ok(keys.includes(phonetic('tostado')));
  assert.ok(keys.includes(phonetic('cafetostado')));
});

test('name similarity ranks identical, sound-alike, contained and unrelated names', () => {
  assert.equal(nameSimilarity('Café Tostado', 'CAFE TOSTADO SPA'), 1);
  assert.ok(nameSimilarity('Kafe Tostado', 'Café Tostado') >= 0.9);
  assert.ok(nameSimilarity('Tostado', 'Café Tostado') >= 0.75);
  assert.ok(nameSimilarity('Kumelen', 'Kumelén Tecnología SpA') >= 0.92, 'descriptive extra words barely count');
  assert.ok(nameSimilarity('Kumelen', 'Kumelen Rayen Antu') < 0.9, 'distinctive extra words count');
  assert.ok(nameSimilarity('Kumelen', 'Renolit') < 0.7);
  assert.ok(nameSimilarity('Kafe Tostado', 'XO CAFE') < 0.75, 'sharing only a generic word stays below the amber line');
  assert.ok(nameSimilarity('Kafe Tostado', 'Café Q') < 0.75);
  assert.ok(nameSimilarity('Kafe Tostado', 'CAFE TOSTADO SPA') >= 0.9);
});

test('marks: live, same-class, near-identical is red; dead marks never block', () => {
  const cafe = categoryById('cafe');
  const today = new Date('2026-12-04');
  const base = { classes: [30], status: 'Registrada', expires: '2031-01-01' };
  assert.equal(rateMark({ ...base, similarity: 0.95 }, cafe, today).level, 'red');
  assert.equal(rateMark({ ...base, similarity: 0.8 }, cafe, today).level, 'amber');
  assert.equal(rateMark({ ...base, classes: [12], similarity: 0.99 }, cafe, today).level, 'amber');
  assert.equal(rateMark({ ...base, classes: [12], similarity: 0.9 }, cafe, today).level, 'green');
  assert.equal(rateMark({ ...base, status: 'Denegada', similarity: 1 }, cafe, today).level, 'green');
  assert.equal(rateMark({ ...base, status: 'En Trámite', expires: '', similarity: 1 }, cafe, today).level, 'red');
  assert.equal(isLiveMark({ status: 'Registrada', expires: '2020-01-01' }, today), false);
});

test('companies: active in the same activity is red, other activity amber only when identical', () => {
  const software = categoryById('software');
  assert.equal(rateCompany({ similarity: 1, activities: ['620100'], active: true }, software).level, 'red');
  assert.equal(rateCompany({ similarity: 1, activities: ['561000'], active: true }, software).level, 'amber');
  assert.equal(rateCompany({ similarity: 1, activities: ['620100'], active: false }, software).level, 'green');
  assert.equal(worst(['green', 'amber', 'unknown']), 'amber');
});

test('categories are well formed and match activity codes by prefix', () => {
  const ids = new Set();
  for (const c of CATEGORIES) {
    assert.ok(!ids.has(c.id), `duplicate category ${c.id}`);
    ids.add(c.id);
    assert.ok(c.nice.every((n) => n >= 1 && n <= 45), `${c.id}: Nice classes are 1 to 45`);
    assert.ok(c.ciiu.every((p) => /^\d{2,6}$/.test(p)), `${c.id}: activity prefixes are digits`);
  }
  assert.ok(activityInCategory('561000', categoryById('restaurante')));
  assert.ok(!activityInCategory('620100', categoryById('restaurante')));
  assert.ok(activityInCategory('11100', categoryById('agricola')), 'a 5-digit code is padded to 6');
});

test('NIC Chile WHOIS answers are read as available, registered or unknown', () => {
  assert.equal(parseNicWhois('ejemplo123.cl: no entries found.'), 'available');
  assert.equal(parseNicWhois('Domain name: google.cl\nRegistrant name: Google LLC\nExpiration date: 2027-11-20'), 'registered');
  assert.equal(parseNicWhois(''), 'unknown');
  assert.equal(parseNicWhois('Too many queries'), 'unknown');
});

test('domain labels for a name', () => {
  assert.deepEqual(domainLabels('cafe tostado'), ['cafetostado', 'cafe-tostado']);
  assert.deepEqual(domainLabels('kumelen'), ['kumelen']);
});

test('RDAP bootstrap lookup picks the https server for a TLD', () => {
  const boot = { services: [[['com', 'net'], ['http://x/', 'https://rdap.verisign.com/com/v1/']], [['io'], ['https://rdap.nic.io/']]] };
  assert.equal(rdapBaseFor(boot, 'com'), 'https://rdap.verisign.com/com/v1/');
  assert.equal(rdapBaseFor(boot, 'io'), 'https://rdap.nic.io/');
  assert.equal(rdapBaseFor(boot, 'cl'), null);
});

test('TLD list is trimmed to at most 10 safe TLDs, never .cl', () => {
  assert.deepEqual(parseTlds('.com,io,cl,bad!,net,org,app,dev'), ['com', 'io', 'net', 'org', 'app', 'dev']);
  assert.equal(parseTlds('a1,com,io,net,org,app,dev,ai,co,lat,shop,store,online').length, 10);
  assert.deepEqual(parseTlds(undefined), ['com']);
  assert.deepEqual(parseTlds(''), []);
});

test('several rubros merge into one: union of classes and activity codes, one main class each', async () => {
  const { mergeCategories, mainClasses } = await import('../site/js/core/categories.js');
  const m = mergeCategories(['cafe', 'restaurante', 'nope']);
  assert.ok(m.nice.includes(30) && m.nice.includes(43));
  assert.ok(activityInCategory('561000', m) && activityInCategory('107900', m));
  assert.deepEqual(mainClasses(m), [30, 43]);
  assert.equal(mergeCategories(['software']).id, 'software');
  assert.equal(mergeCategories([]), null);
  assert.ok(CATEGORIES.every((c) => c.icon && c.short), 'every rubro has an icon and a short label');
});

test('costs: 3 UTM per main class, a free .cl adds a year with IVA, a taken one adds nothing', async () => {
  const { estimateCosts } = await import('../site/js/costs.js');
  const utm = { value: 70000, date: '2026-12-01' };
  const free = estimateCosts(categoryById('software'), utm, false);
  const mark = free.steps.filter((s) => /marca/.test(s.what)).reduce((t, s) => t + s.amount, 0);
  assert.equal(mark, 210000);
  assert.equal(free.steps[0].what, 'Inscribe el dominio .cl', 'the .cl goes first: first come, first served');
  assert.equal(free.total, 210000 + Math.round(9990 * 1.19));
  assert.equal(estimateCosts(categoryById('software'), utm, true).total, 210000);
});

test('generic WHOIS answers from other registries are read too', () => {
  assert.equal(parseNicWhois('NOT FOUND'), 'available');
  assert.equal(parseNicWhois('Domain not found.'), 'available');
  assert.equal(parseNicWhois('Domain Name: google.io\nRegistry Domain ID: abc\nRegistrar: MarkMonitor'), 'registered');
});

test('sound-alike keys: gua/hua/wa, n before b, and a leading es', async () => {
  const { phonetic } = await import('../site/js/core/normalize.js');
  const { similarityDetail } = await import('../site/js/core/similarity.js');
  assert.equal(phonetic('Wawa'), phonetic('Guagua'));
  assert.equal(phonetic('Huala'), phonetic('Wala'));
  assert.equal(phonetic('Enbase'), phonetic('Embase'));
  assert.equal(phonetic('Espot'), phonetic('Spot'));
  assert.equal(similarityDetail('Kafe Tostado', 'Café Tostado').kind, 'sound');
  assert.equal(similarityDetail('Café Tostado', 'CAFE TOSTADO SPA').kind, 'same');
});
