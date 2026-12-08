import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { runIdentityCorpus } from './identity-corpus.mjs';
import { evaluateIdentityFixture, runIdentityEvaluation } from './identity-evaluation.mjs';

const require = createRequire(import.meta.url);
const { createCanvas } = require('@napi-rs/canvas');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { createWorker } = require('tesseract.js');

const output = process.argv[2];
if (!output || existsSync(output)) throw new Error('Informe um diretório de evidências novo.');
const directory = resolve(output);
const cpuStart = process.cpuUsage();
const started = performance.now();
const rssStart = process.memoryUsage().rss;
const raw = await runIdentityCorpus(join(directory, 'corpus'));

const worker = await createWorker('por', 1, {
  langPath: resolve('node_modules/@tesseract.js-data/por/4.0.0_best_int'),
  cacheMethod: 'none',
});
const development = [];
let evaluation;
let refinement;

try {
  for (const row of raw.optical) {
    const fixture = raw.fixtures.find(({ id }) => id === row.id);
    development.push({
      id: row.id,
      type: row.type,
      quality: fixture.variant,
      ...(await evaluateIdentityFixture(worker, fixture, await readFile(fixture.file), {
        text: row.ocrText,
        confidence: row.confidence,
        milliseconds: row.milliseconds,
      })),
    });
  }
  refinement = await runIdentityEvaluation(
    worker,
    directory,
    './fixtures/identity/evaluation.json',
  );
  evaluation = await runIdentityEvaluation(
    worker,
    directory,
    './fixtures/identity/evaluation-holdout.json',
  );
} finally {
  await worker.terminate();
}

function summarize(cases) {
  const counters = { MATCH: 0, CORRECT_ABSENCE: 0, INVENTION: 0, OMISSION: 0, WRONG_VALUE: 0 };
  for (const { fields } of cases) for (const { result } of fields) counters[result]++;
  const expectedFields = counters.MATCH + counters.WRONG_VALUE + counters.OMISSION;
  const suggestedFields = counters.MATCH + counters.WRONG_VALUE + counters.INVENTION;
  const exactDocuments = cases.filter(({ fields }) =>
    fields.every(({ result }) => result === 'MATCH' || result === 'CORRECT_ABSENCE'),
  ).length;
  const times = cases.map(({ milliseconds }) => milliseconds).sort((a, b) => a - b);
  const fieldNames = [...new Set(cases.flatMap(({ fields }) => fields.map(({ field }) => field)))];
  return {
    documents: cases.length,
    expectedFields,
    suggestedFields,
    exactDocuments,
    exactDocumentRate: exactDocuments / cases.length,
    ...counters,
    precision: suggestedFields ? counters.MATCH / suggestedFields : null,
    recall: expectedFields ? counters.MATCH / expectedFields : null,
    byField: Object.fromEntries(
      fieldNames.map((name) => {
        const values = cases.flatMap(({ fields }) => fields).filter(({ field }) => field === name);
        const match = values.filter(({ result }) => result === 'MATCH').length;
        const expected = values.filter((value) => value.expected !== null).length;
        const suggested = values.filter((value) => value.observed !== null).length;
        return [
          name,
          {
            match,
            expected,
            suggested,
            precision: suggested ? match / suggested : null,
            recall: expected ? match / expected : null,
          },
        ];
      }),
    ),
    milliseconds: {
      minimum: times[0],
      median: times[Math.floor((times.length - 1) / 2)],
      maximum: times.at(-1),
    },
  };
}

const causes = {
  'rg-rotate12': 'Segmentation failed to join the oblique lines of the card.',
  'cin-rotate90': 'Block segmentation read the sideways text in the wrong orientation.',
  'rg-reflection': 'The glare overlaps the CPF digits and destroys part of the signal.',
  'rg-cropped-right': 'The crop removes the end of the name on the right edge.',
};
const baselineOmissions = development.flatMap(({ id, type, quality, A, C }) =>
  A.fields
    .filter(({ result }) => result === 'OMISSION')
    .map((field) => ({
      id,
      type,
      quality,
      cause: causes[id] ?? 'Review required',
      field: field.field,
      expected: field.expected,
      recognizedText: A.text,
      previousResult: field.observed,
      candidate: C.fields.find((candidate) => candidate.field === field.field),
    })),
);

const variantReports = Object.fromEntries(
  Object.entries({
    A: 'OCR original e parser genérico',
    B: 'OCR adaptativo e parser genérico',
    C: 'OCR adaptativo e parser por tipo documental',
  }).map(([variant, title]) => [
    variant,
    {
      title,
      development: summarize(development.map((row) => row[variant])),
      ...Object.fromEntries(
        Object.entries({ refinement, evaluation }).map(([split, corpus]) => [
          split,
          Object.fromEntries(
            ['legible', 'degraded', 'outOfScope'].map((quality) => [
              quality,
              summarize(
                corpus.rows.filter((row) => row.quality === quality).map((row) => row[variant]),
              ),
            ]),
          ),
        ]),
      ),
    },
  ]),
);

const receiptExtractorFile = resolve('apps/api/dist/finance/receipt-extraction.service.js');
if (!existsSync(receiptExtractorFile))
  throw new Error('Compile a API antes de medir os comprovantes.');
const { ReceiptExtractionService } = require(receiptExtractorFile);
const extractor = new ReceiptExtractionService();
const lines = [
  'COMPROVANTE SINTÉTICO SEM VALIDADE',
  'Valor pago: R$ 25,00',
  'Data do pagamento: 30/10/2026',
];
const canvas = createCanvas(1500, 360);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff';
ctx.fillRect(0, 0, 1500, 360);
ctx.fillStyle = '#000';
ctx.font = '44px Arial';
lines.forEach((line, index) => ctx.fillText(line, 30, 64 + 100 * index));
const png = canvas.toBuffer('image/png');
const selectable = await PDFDocument.create();
const font = await selectable.embedFont(StandardFonts.Helvetica);
const front = selectable.addPage([650, 250]);
const back = selectable.addPage([650, 250]);
front.drawText(lines.slice(0, 2).join('\n'), { x: 30, y: 200, size: 20, font });
back.drawText(lines[2], { x: 30, y: 200, size: 20, font });
const scanned = await PDFDocument.create();
const raster = await scanned.embedPng(png);
scanned.addPage([750, 180]).drawImage(raster, { x: 0, y: 0, width: 750, height: 180 });
const overLimit = await PDFDocument.create();
for (let page = 0; page < 4; page++) overLimit.addPage([650, 250]);

const receiptScans = [];
const receiptFields = { paidAmount: '25.00', paidDate: '2026-10-30' };
for (const [id, mimeType, bytes, expected] of [
  ['receipt-image', 'image/png', png, receiptFields],
  [
    'receipt-native-two-pages',
    'application/pdf',
    Buffer.from(await selectable.save()),
    receiptFields,
  ],
  ['receipt-scan', 'application/pdf', Buffer.from(await scanned.save()), receiptFields],
  ['receipt-four-pages', 'application/pdf', Buffer.from(await overLimit.save()), { status: 422 }],
]) {
  const caseStarted = performance.now();
  let observed;
  let method;
  try {
    const result = await extractor.extract(bytes, mimeType);
    method = result.method;
    observed = {
      paidAmount: result.fields.paidAmount?.value ?? null,
      paidDate: result.fields.paidDate?.value ?? null,
    };
  } catch (error) {
    observed = { status: typeof error.getStatus === 'function' ? error.getStatus() : null };
  }
  await writeFile(join(directory, `${id}.${mimeType === 'image/png' ? 'png' : 'pdf'}`), bytes, {
    flag: 'wx',
  });
  receiptScans.push({
    id,
    mimeType,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    method: method ?? null,
    expected,
    observed,
    result: JSON.stringify(observed) === JSON.stringify(expected) ? 'MATCH' : 'MISMATCH',
    milliseconds: Math.round(performance.now() - caseStarted),
  });
}

const report = {
  execution: new Date().toISOString(),
  baseSha: raw.sha,
  parserSha256: raw.candidateParserSha256,
  node: process.version,
  platform: `${process.platform}/${process.arch}`,
  scope:
    'Local deterministic recognition and parsing on synthetic documents; no network, browser or persistence.',
  totalMilliseconds: Math.round(performance.now() - started),
  resourceUsage: {
    rssStart,
    maxRssKiB: process.resourceUsage().maxRSS,
    cpuMicroseconds: process.cpuUsage(cpuStart),
  },
  fixtures: raw.fixtures.map((fixture) =>
    Object.fromEntries(Object.entries(fixture).filter(([property]) => property !== 'file')),
  ),
  textual: raw.textual,
  corruptImage: raw.corruptImage,
  baselineOmissions,
  development,
  refinement,
  evaluation,
  variants: {
    ...variantReports,
    D: {
      status: 'NOT_EXECUTED',
      reason: 'Sem modelo de IA documental local disponível ou envio externo autorizado.',
    },
    E: {
      status: 'NOT_EXECUTED',
      reason: 'Sem fonte de IA documental avaliada para execução híbrida.',
    },
  },
  receiptScans,
};
await writeFile(
  join(directory, 'BENCHMARK_OCR_E_IA.json'),
  `${JSON.stringify(report, null, 2)}\n`,
  { flag: 'wx' },
);
console.log(
  JSON.stringify({
    directory,
    legible: Object.fromEntries(
      ['A', 'B', 'C'].map((variant) => [variant, report.variants[variant].evaluation.legible]),
    ),
    receipts: receiptScans.map(({ id, result }) => ({ id, result })),
  }),
);
