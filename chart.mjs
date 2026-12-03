// The public feed carries only TJ chart data. Video IDs and database positions stay in the world.
const DAY = 86400000;
const GENRES = [['kpop', 'K'], ['pop', 'P'], ['jpop', 'J']];
const iso = date => new Date(date).toISOString().slice(0, 10);

export function reportingEnd(now, scheduled) {
  const kst = new Date(now.getTime() + 9 * 3600000);
  const daysBack = scheduled ? (kst.getUTCDay() || 7) : 1;
  return iso(kst.getTime() - daysBack * DAY);
}

function dateStamp(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || iso(date) !== date) {
    throw new Error('Invalid chart date');
  }
  return date.replaceAll('-', '');
}

function field(value, where) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 180 ||
      /[<>\p{Cc}\p{Cs}\u2028\u2029\uFEFF]/u.test(value)) {
    throw new Error('Invalid title or artist at ' + where);
  }
  return value.trim();
}

export function encodeChart({ start, end, charts }, expectedEnd) {
  const lines = [['CK1', dateStamp(start), dateStamp(end)].join('\t')];
  if (Date.parse(end) - Date.parse(start) !== 29 * DAY || (expectedEnd && end !== expectedEnd))
    throw new Error('Unexpected reporting period');
  for (const [key, code] of GENRES) {
    const rows = charts?.[key];
    if (!Array.isArray(rows) || rows.length !== 100) throw new Error(key + ' must contain 100 songs');
    const numbers = new Set();
    let previous = 1;
    for (let i = 0; i < rows.length; ++i) {
      const { rank, number, title, artist } = rows[i];
      const where = key + ' row ' + (i + 1);
      if (!Number.isInteger(rank) || rank < previous || rank > i + 1)
        throw new Error('Invalid rank at ' + where);
      previous = rank;
      if (typeof number !== 'string' || !/^\d{1,6}$/.test(number) || +number === 0 || numbers.has(+number))
        throw new Error('Invalid or duplicate TJ number at ' + where);
      numbers.add(+number);
      lines.push([code, rank, String(+number), field(title, where), field(artist, where)].join('\t'));
    }
  }
  return lines.join('\n') + '\n';
}

// Reuse the validated copy on a retry, including a retry after a failed Pages deployment.
export function currentFeed(text, end) {
  const rows = text.trimEnd().split('\n');
  if (rows.length !== 301) return false;
  const [version, from, to] = rows.shift().split('\t');
  if (version !== 'CK1' || to !== dateStamp(end)) return false;
  const start = from?.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const charts = {};
  for (const [key] of GENRES) {
    charts[key] = rows.splice(0, 100).map(line => {
      const [, rank, number, title, artist] = line.split('\t');
      return { rank: Number(rank), number, title, artist };
    });
  }
  try { return encodeChart({ start, end, charts }, end) === text; }
  catch { return false; }
}
