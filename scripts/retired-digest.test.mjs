import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import gone from '../api/gone.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('retired Digest paths go to the 410 function, not a redirect', () => {
  const { rewrites, redirects } = JSON.parse(read('vercel.json'));
  for (const source of ['/blog', '/blog/', '/blog/:path*', '/blog/:path*/', '/rss.xml', '/rss.xml/', '/llms-full.txt', '/llms-full.txt/']) {
    assert.ok(rewrites.some((r) => r.source === source && r.destination === '/api/gone'));
  }
  assert.ok(!redirects.some((r) => /^\/blog(?:\/|$)/.test(r.source)));
  for (const [i, suffix] of ['/', '/:path*/', '/:path*'].entries()) {
    assert.deepEqual(redirects[i], {
      source: suffix,
      has: [{ type: 'host', value: 'kenashe.vercel.app' }],
      destination: `https://kenashe.ai${suffix}`,
      permanent: true,
    });
  }
  for (const path of ['src/content/blog', 'src/pages/blog', 'src/pages/rss.xml.ts', 'src/pages/llms-full.txt.ts', '.github/workflows/pipeline.yml']) {
    assert.ok(!existsSync(new URL(`../${path}`, import.meta.url)), path);
  }
  assert.doesNotMatch(read('src/pages/robots.txt.ts'), /Disallow:/i);
  assert.match(read('src/pages/robots.txt.ts'), /sitemap-index\.xml/);
});

test('410 handler sends exact status, headers and GET body with an empty HEAD body', async (t) => {
  const server = createServer(gone).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/gone`, { method });
    assert.equal(response.status, 410);
    assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
    assert.equal(response.headers.get('cache-control'), 'public, max-age=86400');
    assert.equal(await response.text(), method === 'GET' ? '410 Gone' : '');
  }
});
