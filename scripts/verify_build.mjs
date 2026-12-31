import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

const REQUIRED_FILES = [
  'index.html',
  '404.html',
  'CNAME',
  'robots.txt',
  'llms.txt',
  'sitemap-index.xml',
  'og.png',
  'fonts/Vazirmatn-VariableFont_wght.woff2',
];

const TEXT_EXTENSIONS = new Set([
  '.html',
  '.css',
  '.js',
  '.mjs',
  '.xml',
  '.txt',
  '.svg',
  '.json',
]);

const URL_KEYS = new Set([
  '@context',
  '@id',
  'url',
  'codeRepository',
  'contentUrl',
]);

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function getAttr(tag, attrName) {
  const quoted = new RegExp(`\\b${attrName}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, 'i');
  const quotedMatch = tag.match(quoted);
  if (quotedMatch) {
    return quotedMatch[2];
  }
  const unquoted = new RegExp(`\\b${attrName}\\s*=\\s*([^\\s>"']+)`, 'i');
  const unquotedMatch = tag.match(unquoted);
  return unquotedMatch ? unquotedMatch[1] : null;
}

function findMetaContent(html, keyAttr, keyValue) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const attrVal = getAttr(tag, keyAttr);
    if (attrVal && attrVal.toLowerCase() === keyValue.toLowerCase()) {
      return getAttr(tag, 'content');
    }
  }
  return null;
}

function assertHttpsUrlsInJsonLd(node, trail = '$') {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => assertHttpsUrlsInJsonLd(item, `${trail}[${idx}]`));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const nextTrail = `${trail}.${key}`;
      if (URL_KEYS.has(key) && typeof value === 'string') {
        assert.ok(
          value.startsWith('https://'),
          `JSON-LD URL at ${nextTrail} must start with https://, got: ${value}`,
        );
      } else if (key === 'image' && typeof value === 'string') {
        assert.ok(
          value.startsWith('https://'),
          `JSON-LD image URL at ${nextTrail} must start with https://, got: ${value}`,
        );
      } else if (key === 'sameAs') {
        assert.ok(Array.isArray(value), `JSON-LD sameAs at ${nextTrail} must be an array`);
        value.forEach((entry, idx) => {
          assert.equal(typeof entry, 'string', `sameAs[${idx}] must be a string`);
          assert.ok(
            entry.startsWith('https://'),
            `JSON-LD sameAs[${idx}] must start with https://, got: ${entry}`,
          );
        });
      } else if (
        typeof value === 'string' &&
        /^(?:https?:\/\/|\/\/|(?:javascript|data|ftp|ws|wss):)/i.test(value)
      ) {
        assert.ok(
          value.startsWith('https://'),
          `JSON-LD URI at ${nextTrail} must start with https://, got: ${value}`,
        );
      } else {
        assertHttpsUrlsInJsonLd(value, nextTrail);
      }
    }
  }
}

assert.ok(fs.existsSync(DIST_DIR), `Missing build output directory: ${DIST_DIR}`);

for (const relPath of REQUIRED_FILES) {
  const target = path.join(DIST_DIR, relPath);
  assert.ok(fs.existsSync(target), `Missing required build artifact: dist/${relPath}`);
  assert.ok(fs.statSync(target).size > 0, `Empty build artifact: dist/${relPath}`);
}

const cname = fs.readFileSync(path.join(DIST_DIR, 'CNAME'), 'utf8').trim();
assert.equal(cname, 'behnamdev.ir', `dist/CNAME must equal "behnamdev.ir", got "${cname}"`);

const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');

const htmlTagMatch = indexHtml.match(/<html\b[^>]*>/i);
assert.ok(htmlTagMatch, 'Missing <html> tag in dist/index.html');
assert.equal(getAttr(htmlTagMatch[0], 'lang'), 'fa-IR', '<html> must set lang="fa-IR"');
assert.equal(getAttr(htmlTagMatch[0], 'dir'), 'rtl', '<html> must set dir="rtl"');

const metaMatches = [...indexHtml.matchAll(/<meta\b[^>]*>/gi)];
const cspMatch = metaMatches.find(
  (match) => (getAttr(match[0], 'http-equiv') ?? '').toLowerCase() === 'content-security-policy',
);
assert.ok(cspMatch && cspMatch.index !== undefined, 'Missing Content-Security-Policy meta tag in dist/index.html');
const cspContent = getAttr(cspMatch[0], 'content') ?? '';
assert.ok(cspContent.includes("default-src 'none'"), "CSP meta tag must enforce default-src 'none'");

const cspIndex = cspMatch.index;
const firstScriptIndex = indexHtml.search(/<script\b/i);
if (firstScriptIndex !== -1) {
  assert.ok(
    cspIndex < firstScriptIndex,
    `CSP meta tag (index ${cspIndex}) must precede first <script> tag (index ${firstScriptIndex})`,
  );
}

const linkTags = [...indexHtml.matchAll(/<link\b[^>]*>/gi)];
const firstStylesheet = linkTags.find(
  (match) => (getAttr(match[0], 'rel') ?? '').toLowerCase() === 'stylesheet',
);
if (firstStylesheet && firstStylesheet.index !== undefined) {
  assert.ok(
    cspIndex < firstStylesheet.index,
    `CSP meta tag (index ${cspIndex}) must precede first stylesheet <link> (index ${firstStylesheet.index})`,
  );
}

const canonicalTag = linkTags.find(
  (match) => (getAttr(match[0], 'rel') ?? '').toLowerCase() === 'canonical',
);
assert.ok(canonicalTag, 'Missing <link rel="canonical"> in dist/index.html');
const canonicalHref = getAttr(canonicalTag[0], 'href');
assert.ok(
  canonicalHref === 'https://behnamdev.ir/' || canonicalHref === 'https://behnamdev.ir',
  `Unexpected canonical href: ${canonicalHref}`,
);

const ogLocale = findMetaContent(indexHtml, 'property', 'og:locale');
assert.equal(ogLocale, 'fa_IR', `og:locale must be "fa_IR", got "${ogLocale}"`);

const ogSiteName = findMetaContent(indexHtml, 'property', 'og:site_name');
assert.ok(ogSiteName && ogSiteName.trim().length > 0, 'Missing og:site_name meta tag');
assert.ok(
  !/behnamdev/i.test(ogSiteName),
  `og:site_name must not use domain/BehnamDev as brand title, got "${ogSiteName}"`,
);

const titleMatch = indexHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
assert.ok(titleMatch && titleMatch[1].trim().length > 0, 'Missing <title> in dist/index.html');
assert.ok(
  !/behnamdev/i.test(titleMatch[1]),
  `<title> must not use BehnamDev as brand title, got "${titleMatch[1].trim()}"`,
);

const scriptBlocks = [...indexHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const ldJsonMatch = scriptBlocks.find(
  (match) => (getAttr(match[0], 'type') ?? '').toLowerCase() === 'application/ld+json',
);
assert.ok(ldJsonMatch, 'Missing <script type="application/ld+json"> in dist/index.html');

const parsedLd = JSON.parse(ldJsonMatch[1]);
assert.ok(Array.isArray(parsedLd['@graph']), 'JSON-LD root must contain an @graph array');

const graph = parsedLd['@graph'];
const byType = (typeName) =>
  graph.find((item) =>
    Array.isArray(item?.['@type'])
      ? item['@type'].includes(typeName)
      : item?.['@type'] === typeName,
  );

assert.ok(byType('ProfilePage'), 'JSON-LD @graph must include ProfilePage');
const personNode = byType('Person');
assert.ok(personNode, 'JSON-LD @graph must include Person');
assert.equal(personNode.name, 'بهنام', `Person.name must be "بهنام", got "${personNode.name}"`);
assert.equal(
  personNode.alternateName,
  'Behnam',
  `Person.alternateName must be "Behnam", got "${personNode.alternateName}"`,
);
assert.ok(byType('WebSite'), 'JSON-LD @graph must include WebSite');
assert.ok(byType('ItemList'), 'JSON-LD @graph must include ItemList');

assertHttpsUrlsInJsonLd(parsedLd);

const notFoundHtml = fs.readFileSync(path.join(DIST_DIR, '404.html'), 'utf8');
const notFoundRobots = findMetaContent(notFoundHtml, 'name', 'robots') ?? '';
assert.ok(
  notFoundRobots.toLowerCase().includes('noindex') || /\bnoindex\b/i.test(notFoundHtml),
  'dist/404.html must contain noindex',
);

const allDistFiles = walkFiles(DIST_DIR);
for (const filePath of allDistFiles) {
  const rel = path.relative(DIST_DIR, filePath);
  assert.ok(!filePath.endsWith('.map'), `Source map leaked in production build: dist/${rel}`);

  const ext = path.extname(filePath).toLowerCase();
  if (!TEXT_EXTENSIONS.has(ext)) {
    continue;
  }

  const text = fs.readFileSync(filePath, 'utf8');

  assert.ok(
    !/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(text),
    `External Google Fonts reference found in dist/${rel}`,
  );

  if (ext === '.html' || ext === '.svg' || ext === '.xml') {
    assert.ok(
      !/\bhref\s*=\s*(?:["']\s*javascript:|javascript:)/i.test(text),
      `Unsafe javascript: href found in dist/${rel}`,
    );
  }

  if (ext === '.html') {
    const anchors = text.match(/<a\b[^>]*>/gi) ?? [];
    for (const anchor of anchors) {
      const targetAttr = getAttr(anchor, 'target');
      if (targetAttr && targetAttr.toLowerCase() === '_blank') {
        const relTokens = (getAttr(anchor, 'rel') ?? '')
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);
        assert.ok(
          relTokens.includes('noopener'),
          `External <a target="_blank"> missing rel="noopener" in dist/${rel}: ${anchor}`,
        );
      }
    }
  }
}

process.stdout.write(`verify_build: verified ${allDistFiles.length} built files in dist/\n`);
