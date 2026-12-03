import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentFeed, encodeChart, reportingEnd } from './chart.mjs';

function example() {
  const charts = {};
  for (const key of ['kpop', 'pop', 'jpop']) {
    charts[key] = Array.from({ length: 100 }, (_, i) => ({
      rank: i + 1, number: String(i + 100), title: key + ' 곡 ' + i, artist: '가수',
    }));
  }
  return { start: '2026-01-03', end: '2026-02-01', charts };
}

test('Korean schedule ends on the latest completed Sunday, also after a delay', () => {
  assert.equal(reportingEnd(new Date('2026-02-01T21:07:00Z'), true), '2026-02-01');
  assert.equal(reportingEnd(new Date('2026-02-02T00:37:00Z'), true), '2026-02-01');
  assert.equal(reportingEnd(new Date('2026-02-03T05:00:00Z'), true), '2026-02-01');
  assert.equal(reportingEnd(new Date('2026-02-08T14:59:59Z'), true), '2026-02-01');
  assert.equal(reportingEnd(new Date('2026-02-08T15:00:00Z'), true), '2026-02-08');
  assert.equal(reportingEnd(new Date('2026-01-01T01:00:00Z'), false), '2025-12-31');
});

test('fixed order, tied ranks, complete canonical feed and same-week skip', () => {
  const data = example();
  data.charts.pop[1].rank = 1;
  data.charts.kpop[0].number = '000100';
  const feed = encodeChart(data);
  const lines = feed.split('\n');
  assert.equal(lines.length, 302);
  assert.equal(lines[0], 'CK1\t20260103\t20260201');
  assert.equal(lines[1], 'K\t1\t100\tkpop 곡 0\t가수');
  assert.equal(lines[102], 'P\t1\t101\tpop 곡 1\t가수');
  assert.equal(lines[300], 'J\t100\t199\tjpop 곡 99\t가수');
  assert.equal(lines[301], '');
  assert.equal(currentFeed(feed, data.end), true);
  assert.equal(currentFeed(feed, '2026-02-08'), false);
  for (const invalid of [feed.slice(0, -30), feed.replace('P\t', 'K\t'), feed.replace('가수', ''), feed + '\n'])
    assert.equal(currentFeed(invalid, data.end), false);
});

test('reject outdated, malformed or incomplete input before publishing', () => {
  assert.throws(() => encodeChart(example(), '2026-02-08'));
  for (const alter of [
    c => { c.end = '2026-02-30'; },
    c => { c.start = '2026-01-04'; },
    c => { delete c.charts.jpop; },
    c => c.charts.pop.pop(),
    c => { c.charts.pop[2].rank = 1; },
    c => { c.charts.pop[2].rank = 4; },
    c => { c.charts.pop[0].rank = 0; },
    c => { c.charts.pop[1].number = '100'; },
  ]) {
    const data = example();
    alter(data);
    assert.throws(() => encodeChart(data));
  }
  for (const invalid of ['', '   ', 'x\tz', 'x\rz', 'x\nz', '<b>', '\u0000', '곡'.repeat(181)]) {
    const data = example();
    data.charts.jpop[99].title = invalid;
    assert.throws(() => encodeChart(data));
  }
  for (const invalid of ['0', '1234567', '123X', '-1']) {
    const data = example();
    data.charts.kpop[0].number = invalid;
    assert.throws(() => encodeChart(data));
  }
});
