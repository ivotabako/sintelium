import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/lib/content.mjs';
import { validateRouting } from '../scripts/lib/validate-routing.mjs';

const fixture = () => structuredClone(loadContent());
test('the current route catalogue and both hosting configurations validate', () => {
  for (const basePath of ['', '/sintelium']) {
    const content = fixture();
    content.site.basePath = basePath;
    assert.doesNotThrow(() => validateRouting(content));
  }
});
test('unsafe paths, duplicate routes, and incorrect locale prefixes are rejected', () => {
  for (const route of ['/en/../../outside/', '/en/?x=1/', '/es/wrong/']) {
    const content = fixture();
    content.pages.home.routes.en = route;
    assert.throws(() => validateRouting(content), /path|prefix/);
  }
  const content = fixture();
  content.pages.about.routes.en = content.pages.home.routes.en;
  assert.throws(() => validateRouting(content), /Duplicate route/);
});
test('unsupported locales and broken navigation/category references are rejected', () => {
  const content = fixture();
  content.site.locales.push('fr');
  assert.throws(() => validateRouting(content), /exactly en and es/);
  content.site.locales.pop();
  content.navigation.primary[0].routeId = 'missing';
  assert.throws(() => validateRouting(content), /Unknown navigation/);
  content.navigation.primary[0].routeId = 'home';
  content.servicesData.categories[0].relatedCategoryIds = ['missing'];
  assert.throws(() => validateRouting(content), /Unknown related/);
});
test('contact links and domain reject executable schemes and attribute delimiters', () => {
  for (const bookingUrl of ['javascript:alert(1)', 'https://example.com/"onclick="bad']) {
    const content = fixture();
    content.site.contact.bookingUrl = bookingUrl;
    assert.throws(() => validateRouting(content), /HTTP/);
  }
  const content = fixture();
  content.site.domain = 'https://example.com/path';
  assert.throws(() => validateRouting(content), /origin/);
  content.site.domain = 'https://example.com';
  content.site.contact.email = 'name"@example.com';
  assert.throws(() => validateRouting(content), /email/);
});

test('project links require translated text and safe URLs', () => {
  for (const href of ['javascript:alert(1)', '//example.com/', '/../../outside/', 'https://example.com/"bad']) {
    const content = fixture();
    content.navigation.projects.items.push({ label: { en: 'Demo', es: 'Demo' }, href: { en: href, es: href } });
    assert.throws(() => validateRouting(content), /Project/);
  }
  const content = fixture();
  content.navigation.projects.items.push({ label: { en: 'Demo', es: 'Demo' }, href: { en: 'https://example.com/', es: '/es/' } });
  assert.doesNotThrow(() => validateRouting(content));
  delete content.navigation.projects.items.at(-1).label.es;
  assert.throws(() => validateRouting(content), /Project label/);
});

test('optional project descriptions and repository links must be localized and safe', () => {
  const valid = { label: { en: 'Demo', es: 'Demo' }, href: { en: 'https://example.com/', es: 'https://example.com/' }, description: { en: 'Description', es: 'Descripción' }, repository: { label: { en: 'Source', es: 'Código' }, href: { en: 'https://example.com/source', es: 'https://example.com/source' } } };
  const content = fixture();
  content.navigation.projects.items = [valid];
  assert.doesNotThrow(() => validateRouting(content));
  for (const mutate of [
    item => delete item.description.es,
    item => delete item.repository.label.es,
    item => delete item.repository.href.es,
    item => { item.repository.href.en = 'javascript:alert(1)'; },
    item => { item.repository.href.en = 'https://example.com/"bad'; }
  ]) {
    const item = structuredClone(valid);
    mutate(item);
    content.navigation.projects.items = [item];
    assert.throws(() => validateRouting(content), /Project/);
  }
});
