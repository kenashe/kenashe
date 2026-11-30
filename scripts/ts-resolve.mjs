// Lets Node run the TypeScript data files directly in tests: resolves extension-less relative
// imports (the form Astro/Vite use) to their .ts file. Test-only; the site build does not use it.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({ resolve(spec, ctx, next) {
  if (spec.startsWith('.') && !/\.\w+$/.test(spec)) {
    const u = new URL(spec + '.ts', ctx.parentURL);
    if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
  }
  return next(spec, ctx);
}});
