import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { Medication, normalizeForm } from '../db/types';
import { searchDrugLabels } from '../services/api';
import {
  formatDateSlash,
  formatDay,
  formatRelativeDayFr,
  formatShortWeekday,
  greetingFr,
} from '../services/dates';
import { buildAdherenceReport } from '../services/report';

describe('medication form normalization', () => {
  it('accepts valid medication forms and falls back to capsule', () => {
    assert.equal(normalizeForm('capsule'), 'capsule');
    assert.equal(normalizeForm('tablet'), 'tablet');
    assert.equal(normalizeForm('bottle'), 'bottle');
    assert.equal(normalizeForm('pillbox'), 'pillbox');
    assert.equal(normalizeForm('syrup'), 'capsule');
    assert.equal(normalizeForm(null), 'capsule');
    assert.equal(normalizeForm(undefined), 'capsule');
    assert.equal(normalizeForm(42), 'capsule');
  });
});

describe('French date and greeting helpers', () => {
  it('formats day headings, slash dates, and short weekdays in French', () => {
    const sunday = new Date(2026, 11, 20, 10, 0);
    const monday = new Date(2026, 11, 21, 10, 0);

    assert.equal(formatDateSlash(sunday), '20/12/2026');
    assert.equal(formatDay(sunday), 'Dimanche 20 Décembre');
    assert.equal(formatShortWeekday(sunday), 'Dim');
    assert.equal(formatShortWeekday(monday), 'Lun');
  });

  it('formats relative days and greetings in French', () => {
    const today = new Date(2026, 11, 20, 12, 0);

    assert.equal(formatRelativeDayFr(new Date(2026, 11, 20, 8, 0), today), "Aujourd'hui");
    assert.equal(formatRelativeDayFr(new Date(2026, 11, 19, 8, 0), today), 'Hier');
    assert.equal(formatRelativeDayFr(new Date(2026, 11, 21, 8, 0), today), 'Demain');
    assert.equal(formatRelativeDayFr(new Date(2026, 11, 23, 8, 0), today), 'Mercredi 23 Décembre');

    assert.equal(greetingFr(new Date(2026, 11, 20, 9, 0)), 'Bonjour');
    assert.equal(greetingFr(new Date(2026, 11, 20, 17, 59)), 'Bonjour');
    assert.equal(greetingFr(new Date(2026, 11, 20, 18, 0)), 'Bonsoir');
    assert.equal(greetingFr(new Date(2026, 11, 20, 4, 59)), 'Bonsoir');
  });
});

describe('buildAdherenceReport', () => {
  it('generates a French summary with overall adherence, per-medication lines, and active treatments', () => {
    const activeMed: Medication = {
      id: 'med-1',
      name: 'Amoxicilline',
      dosage: '500 mg',
      form: 'capsule',
      times: ['08:00', '20:00'],
      startDate: '2026-12-20',
      endDate: '2026-12-27',
      notes: 'Pendant le repas',
      createdAt: '2026-12-20T08:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    };
    const finishedMed: Medication = {
      ...activeMed,
      id: 'med-2',
      name: 'Ancien traitement',
      endDate: '2026-12-10',
      notes: '',
    };

    const report = buildAdherenceReport({
      from: new Date(2026, 11, 14),
      to: new Date(2026, 11, 20),
      overall: { taken: 3, missed: 1, rate: 75 },
      byMedication: [{ medicationId: 'med-1', name: 'Amoxicilline', dosage: '500 mg', taken: 3, missed: 1, rate: 75 }],
      medications: [activeMed, finishedMed],
      today: '2026-12-20',
    });

    assert.match(report, /Bilan d’observance Medika/);
    assert.match(report, /Prises effectuées : 75% \(3 prises, 1 manquées\)/);
    assert.match(report, /Par médicament/);
    assert.match(report, /- Amoxicilline 500 mg : 75% \(3 sur 4\)/);
    assert.match(report, /Traitements en cours/);
    assert.match(report, /- Amoxicilline 500 mg · 2 fois par jour · 08:00 · 20:00, jusqu’au 27 déc\. 2026 — Pendant le repas/);
    assert.doesNotMatch(report, /Ancien traitement/);
  });

  it('handles empty periods without scheduled doses', () => {
    const report = buildAdherenceReport({
      from: new Date(2026, 11, 14),
      to: new Date(2026, 11, 20),
      overall: { taken: 0, missed: 0, rate: null },
      byMedication: [],
      medications: [],
      today: '2026-12-20',
    });

    assert.match(report, /Prises effectuées : aucune prise prévue \(0 prises, 0 manquées\)/);
    assert.doesNotMatch(report, /Traitements en cours/);
  });
});

describe('openFDA drug label search', () => {
  it('short-circuits blank queries and handles 404 or server errors', async () => {
    const originalFetch = globalThis.fetch;
    let called = 0;

    try {
      globalThis.fetch = (async () => {
        called += 1;
        return new Response('', { status: 404 });
      }) as typeof fetch;

      assert.deepEqual(await searchDrugLabels('  "" \\  '), []);
      assert.equal(called, 0);

      assert.deepEqual(await searchDrugLabels('UnknownDrug'), []);
      assert.equal(called, 1);

      globalThis.fetch = (async () => new Response('down', { status: 503 })) as typeof fetch;
      await assert.rejects(() => searchDrugLabels('Amoxicillin'), /status 503/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('strips repeated section headings, deduplicates matches, and caps at 8 labels', async () => {
    const originalFetch = globalThis.fetch;
    let capturedUrl = '';

    try {
      const results = [
        {
          id: 'r1',
          openfda: {
            brand_name: ['Tylenol'],
            generic_name: ['ACETAMINOPHEN'],
            manufacturer_name: ['Kenvue'],
            route: ['ORAL'],
          },
          purpose: ['Purpose Pain reliever / fever reducer'],
          boxed_warning: ['BOXED WARNING Do not exceed 4,000 mg daily'],
          dosage_and_administration: ['2 Directions Take 1 tablet every 6 hours'],
        },
        {
          id: 'r2-dup',
          openfda: {
            brand_name: ['tylenol'],
            generic_name: ['acetaminophen'],
            manufacturer_name: ['kenvue'],
          },
          purpose: ['Duplicate should be skipped'],
        },
        ...Array.from({ length: 9 }, (_, index) => ({
          id: `extra-${index}`,
          openfda: {
            brand_name: [`Brand ${index}`],
            generic_name: [`Generic ${index}`],
            manufacturer_name: ['Lab'],
          },
          indications_and_usage: ['1 INDICATIONS AND USAGE Temporary relief'],
          warnings: ['Warnings Consult a doctor'],
        })),
      ];

      globalThis.fetch = (async (input: string | URL | Request) => {
        capturedUrl = String(input);
        return new Response(JSON.stringify({ results }), { status: 200 });
      }) as typeof fetch;

      const labels = await searchDrugLabels('Tylenol');

      assert.match(capturedUrl, /https:\/\/api\.fda\.gov\/drug\/label\.json\?search=/);
      assert.equal(labels.length, 8);
      assert.deepEqual(labels[0], {
        id: 'r1',
        brandName: 'Tylenol',
        genericName: 'ACETAMINOPHEN',
        manufacturer: 'Kenvue',
        route: 'ORAL',
        purpose: 'Pain reliever / fever reducer',
        warnings: 'Do not exceed 4,000 mg daily',
        directions: 'Take 1 tablet every 6 hours',
      });
      assert.equal(labels[1].id, 'extra-0');
      assert.equal(labels[1].purpose, 'Temporary relief');
      assert.equal(labels[1].warnings, 'Consult a doctor');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('UI assets and Expo config integrity', () => {
  it('ensures every static PNG required by theme/assets.ts exists and is a valid PNG', () => {
    const root = process.cwd();
    const assetsModule = fs.readFileSync(path.join(root, 'theme', 'assets.ts'), 'utf8');
    const matches = [...assetsModule.matchAll(/require\(['"](\.\.\/assets\/ui\/[^'"]+\.png)['"]\)/g)];

    assert.equal(matches.length, 14);
    for (const match of matches) {
      const relativeFromTheme = match[1];
      const filePath = path.resolve(root, 'theme', relativeFromTheme);
      assert.ok(fs.existsSync(filePath), `Missing UI asset: ${filePath}`);
      const buffer = fs.readFileSync(filePath);
      assert.ok(buffer.length > 100, `Unexpected tiny PNG: ${filePath}`);
      assert.deepEqual([...buffer.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `Invalid PNG header: ${filePath}`);
    }
  });

  it('keeps mobile-only Expo platforms and valid app.json asset paths', () => {
    const root = process.cwd();
    const config = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')) as {
      expo: {
        platforms: string[];
        icon: string;
        android: {
          adaptiveIcon: {
            foregroundImage: string;
            backgroundImage: string;
            monochromeImage: string;
          };
        };
      };
    };

    assert.deepEqual(config.expo.platforms, ['ios', 'android']);
    const iconPaths = [
      config.expo.icon,
      config.expo.android.adaptiveIcon.foregroundImage,
      config.expo.android.adaptiveIcon.backgroundImage,
      config.expo.android.adaptiveIcon.monochromeImage,
    ];
    for (const relPath of iconPaths) {
      const resolved = path.resolve(root, relPath);
      assert.ok(fs.existsSync(resolved), `Missing Expo asset: ${resolved}`);
    }
  });
});
