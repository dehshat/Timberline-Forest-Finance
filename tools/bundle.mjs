// Bundles generated and third-party code the web app imports. Output is committed, so running the app needs no build step.
//   node tools/bundle.mjs core      after `cd core && gradle jsNodeProductionLibraryDistribution`
//   node tools/bundle.mjs supabase  after changing the version in package.json
import { build } from 'esbuild';
const jobs = {
  core: { entryPoints: ['core/build/dist/js/productionLibrary/timberline-core.mjs'], outfile: 'web/js/core/engine.mjs', banner: { js: '// Generated from core/ by `npm run core`. Do not edit.' } },
  supabase: { stdin: { contents: "export { createClient } from '@supabase/supabase-js';", resolveDir: '.' }, outfile: 'web/js/vendor/supabase.mjs', banner: { js: '// @supabase/supabase-js, MIT licence, bundled by tools/bundle.mjs. Do not edit.' } },
};
for (const name of process.argv.slice(2)) { const j = jobs[name]; if (!j) throw new Error(`Unknown bundle: ${name}`); await build({ ...j, bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none' }); console.log('wrote', j.outfile); }
