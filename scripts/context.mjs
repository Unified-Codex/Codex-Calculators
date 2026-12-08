import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root));
const tools = JSON.parse(read('tools.json'));
const shared = {
  themes: ['js/themes.js', 'css/themes.css', 'css/codexGlobalSelectorStyles.css'],
  timezone: ['js/codexTimezoneController.js', 'css/codexTimezoneSearchStyles.css', 'templates/home.html'],
  translations: ['i18n/rivenI18n.js', 'tools.json', 'scripts/check.mjs'],
  release: ['version.js', 'scripts/release.mjs', '.github/workflows/verify-translations.yml'],
};
const [topic, format, ...extra] = process.argv.slice(2);
if ((!Object.hasOwn(tools, topic) && !Object.hasOwn(shared, topic)) ||
    extra.length || (format && !['--measure', '--summary'].includes(format))) {
  console.error('Usage: node scripts/context.mjs <topic> [--measure|--summary]');
  console.error('Topics: ' + [...Object.keys(shared), ...Object.keys(tools)].join(', '));
  process.exit(1);
}

const tool = Object.hasOwn(tools, topic);
const candidates = tool
  ? ['tools.json', 'templates/' + topic + '.html', 'templates/icons/' + topic + '.html',
     'css/' + topic + '.css', 'i18n/tools/' + topic + '.js',
     ...tools[topic].scripts.filter(file => !file.startsWith('data/'))]
  : shared[topic];
const files = [...new Set(candidates)].filter(file => fs.existsSync(new URL(file, root)));
const focusedTest = tool ? 'node scripts/browser.mjs --tool ' + topic : 'node scripts/browser.mjs';
const hints = {
  translations: 'Read only the affected i18n/locales/<lang>.js or i18n/tools/<tool>.js.',
  release: 'Use data/patchNotesData.js only for public-facing notes. Generated outputs come from the build.',
};
const manifest = [...files, 'Test: node scripts/build.mjs && ' + focusedTest,
  'Skip generated outputs, bulk catalogs, artwork and full logs.', hints[topic]].filter(Boolean).join('\n');

if (format === '--measure' || format === '--summary') {
  const sizes = Object.fromEntries(files.map(file => [file, fs.statSync(new URL(file, root)).size]));
  const result = {
    topic, files: files.length,
    sourceBytes: Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0),
    manifestBytes: Buffer.byteLength(manifest + '\n'),
  };
  if (format === '--measure') result.bytesByFile = sizes;
  console.log(JSON.stringify(result));
} else {
  console.log(manifest);
}
