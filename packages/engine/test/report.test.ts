import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTreasury,
  buildExecutiveBrief,
  buildTreasuryReportCsv,
  createSampleTreasuryInput,
} from '../src/index.ts';

describe('P2 Treasury Report & Plain-English Brief (§3.3, §6)', () => {
  it('generates a plain-English brief strictly from precomputed snapshot numbers', () => {
    const input = createSampleTreasuryInput('2026-12-06');
    const snapshot = analyzeTreasury(input);
    const brief = buildExecutiveBrief(snapshot, input.obligations, input.revenues);

    assert.ok(brief.headline.includes('ACTION NEEDED'));
    assert.ok(brief.summary.includes('18.2 days'));
    assert.ok(brief.summary.includes('52.4 days'));
    assert.ok(brief.summary.includes('day +17'));
    assert.ok(brief.highlights.some((h) => h.includes('65.2%')));
    assert.ok(brief.disclaimer.includes('Runway Treasury'));
  });

  it('exports a valid CSV report containing valuation, runway, and confirmed obligations', () => {
    const input = createSampleTreasuryInput('2026-12-06');
    const snapshot = analyzeTreasury(input);
    const csv = buildTreasuryReportCsv(snapshot, input.obligations, input.revenues);

    assert.ok(csv.includes('section,name,value,unit_or_frequency,notes'));
    assert.ok(csv.includes('valuation,STABLE,8000.00,USD,'));
    assert.ok(csv.includes('runway,stable_runway_days,18.2,days,'));
    assert.ok(csv.includes('obligation,Team payroll,5000.00,BIWEEKLY,'));
  });
});
