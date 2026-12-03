import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentFeed, encodeChart, reportingEnd } from './chart.mjs';

const read = file => fs.readFileSync(file, 'utf8');
const fetchTool = fileURLToPath(new URL('./fetch_tj_chart.mjs', import.meta.url));
const args = process.argv.slice(2);

function collect(end) {
  const temp = fs.mkdtempSync(path.join(tmpdir(), 'tj-charts-'));
  const raw = path.join(temp, 'input.json');
  try {
    execFileSync(process.execPath, [fetchTool, '--out', raw, '--end', end, '--days', '30'], {
      stdio: 'inherit', timeout: 120000, env: { ...process.env, TZ: 'Asia/Seoul' },
    });
    return encodeChart(JSON.parse(read(raw)), end);
  } finally {
    fs.rmSync(raw, { force: true });
    fs.rmdirSync(temp);
  }
}

if (args.length === 3 && args[0] === '--offline') {
  // Offline checks never replace a working file or publish anything.
  fs.writeFileSync(args[2], encodeChart(JSON.parse(read(args[1]))), { flag: 'wx' });
} else if (args.length === 1 && args[0] === '--weekly') {
  const scheduled = process.env.GITHUB_EVENT_NAME === 'schedule';
  const end = reportingEnd(new Date(), scheduled);
  const previous = fs.existsSync('chart.tsv') ? read('chart.tsv') : '';
  const feed = scheduled && currentFeed(previous, end) ? previous : collect(end);
  fs.mkdirSync('_site');
  fs.writeFileSync('_site/chart.tsv', feed, { flag: 'wx' });
  console.log('Validated 300 songs ending ' + end);
} else {
  throw new Error('Usage: node publish.mjs --offline <input.json> <output.tsv> | --weekly');
}
