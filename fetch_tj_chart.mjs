// TJ TOP100. Usage: node fetch_tj_chart.mjs --out <file> --end YYYY-MM-DD --days 30
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://www.tjmedia.com';
const PAGE = SITE + '/chart/top100';
const API = SITE + '/legacy/api/topAndHot100';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
// TJ 화면의 장르 단추: '' 종합 / 1 가요 / 2 POP / 3 JPOP
const TYPES = [['kpop', '1'], ['pop', '2'], ['jpop', '3']];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function parseArgs(argv) {
  const a = { out: null, end: null, days: 30 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--out') a.out = argv[++i];
    else if (k === '--end') a.end = argv[++i];
    else if (k === '--days') a.days = parseInt(argv[++i], 10);
    else { console.error('모르는 인자: ' + k); process.exit(2); }
  }
  if (!a.out || !(a.days >= 1 && a.days <= 365)) {
    console.error('쓰는 법: node fetch_tj_chart.mjs --out <파일.json> [--end YYYY-MM-DD] [--days 30]');
    process.exit(2);
  }
  return a;
}

// Set-Cookie 들에서 "이름=값" 만 모은다
function cookiesOf(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [res.headers.get('set-cookie') || ''];
  const jar = {};
  for (const c of list) {
    const m = /^\s*([^=;\s]+)=([^;]*)/.exec(c || '');
    if (m) jar[m[1]] = m[2];
  }
  return jar;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let end;
  if (args.end) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.end)) { console.error('--end 는 YYYY-MM-DD'); process.exit(2); }
    end = new Date(args.end + 'T00:00:00');
  } else {
    end = new Date();
    end.setDate(end.getDate() - 1);      // 오늘 치는 아직 다 모이지 않았다
  }
  const start = new Date(end);
  start.setDate(start.getDate() - (args.days - 1));

  const page = await fetch(PAGE, { signal: AbortSignal.timeout(25000), headers: { 'User-Agent': UA } });
  if (!page.ok) throw new Error('차트 화면을 열지 못함: HTTP ' + page.status);
  await page.text();
  const jar = cookiesOf(page);
  const token = jar.CSRF_TOKEN ? decodeURIComponent(jar.CSRF_TOKEN) : '';
  const cookie = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ');

  const charts = {};
  for (const [name, code] of TYPES) {
    const body = new URLSearchParams({ chartType: 'TOP', searchStartDate: ymd(start), searchEndDate: ymd(end), strType: code });
    const res = await fetch(API, {
      method: 'POST', signal: AbortSignal.timeout(25000),
      headers: {
        'User-Agent': UA,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRF-TOKEN': token,
        'Referer': PAGE,
        'Cookie': cookie,
      },
      body,
    });
    if (!res.ok) throw new Error(name + ' 차트: HTTP ' + res.status);
    const j = await res.json();
    if (j.resultCode !== '99' || !j.resultData || !Array.isArray(j.resultData.items)) throw new Error(name + ' 차트: 응답 꼴이 다름 (resultCode ' + j.resultCode + ')');
    charts[name] = j.resultData.items.map((it) => ({
      rank: Number(it.rank),
      number: String(it.pro ?? '').trim(),
      title: String(it.indexTitle ?? '').trim(),
      artist: String(it.indexSong ?? '').trim(),
      icon: String(it.icongubun ?? '').trim(),
    }));
    console.log(name + ': ' + charts[name].length);
    await sleep(800);       // 사람이 단추를 누르는 정도의 간격
  }

  const out = { fetched: new Date().toISOString(), start: ymd(start), end: ymd(end), charts };
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  fs.writeFileSync(args.out, JSON.stringify(out, null, 1) + '\n', 'utf8');
  console.log('기간 ' + out.start + ' ~ ' + out.end + ' → ' + args.out);
}

main().catch((e) => { console.error('실패: ' + (e && e.message ? e.message : e)); process.exit(1); });
