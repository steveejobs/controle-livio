import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
require('tsx/cjs');
const source = resolve('apps/api/src/documents/document-generator.service.ts');
const { DocumentGeneratorService } = require(source);
const { createCanvas } = require('@napi-rs/canvas');
const JSZip = require('jszip');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.mjs');
const standardFontDataUrl =
  resolve(dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts/').replaceAll(
    '\\',
    '/',
  ) + '/';
const generator = new DocumentGeneratorService();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

const person = {
  type: 'PERSON',
  displayName: 'PESSOA SINTÉTICA QA',
  legalName: null,
  taxIdNormalized: '52998224725',
  address: { street: 'Rua Sintética Alfa', number: '42', city: 'Cidade Fictícia', state: 'MA' },
  customFields: { legalIdentity: { birthDate: '1990-05-24' } },
};
const company = {
  type: 'COMPANY',
  displayName: 'EMPRESA QA',
  legalName: 'EMPRESA SINTÉTICA QA LTDA.',
  taxIdNormalized: '11222333000181',
  address: { street: 'Rua Sintética Beta', number: '37', city: 'Cidade Fictícia', state: 'MA' },
  customFields: {
    legalRepresentative: { name: 'REPRESENTANTE SINTÉTICO QA', taxId: '87091994701' },
  },
};
const office = {
  attorneyName: 'PROFISSIONAL SINTÉTICO QA',
  professionalRegistration: 'OAB/XX 00000',
  officeAddress: 'Endereço fictício do escritório',
  jurisdiction: 'Cidade Fictícia/MA',
};
const contract = {
  number: 'QA-CT-0001',
  title: 'Instrumento sintético',
  feeModel: 'FIXED',
  fixedAmount: '1250.00',
  successRate: null,
  currency: 'BRL',
  serviceName: 'Serviço fictício',
  terms: {},
  matter: {
    reference: 'QA-PROC-0001',
    title: 'Processo sintético',
    courtNumberNormalized: null,
    area: null,
  },
  endsAt: null,
  receivables: [
    {
      reference: 'QA-REC-1',
      originalAmount: '1250.00',
      currency: 'BRL',
      installments: [
        { sequence: 1, amount: '750.00', dueDate: new Date('2027-01-15T00:00:00Z') },
        { sequence: 2, amount: '500.00', dueDate: new Date('2027-02-15T00:00:00Z') },
      ],
    },
  ],
};

function checkContent(text, included, excluded) {
  const flat = text.replace(/\s+/g, ' ');
  assert.ok(!/\{\{[^{}]+\}\}/u.test(flat), 'Placeholder remanescente');
  for (const value of included) assert.ok(flat.includes(value), `Campo ausente: ${value}`);
  for (const value of excluded)
    assert.ok(!flat.includes(value), `Campo de outro cadastro: ${value}`);
}

function decodeXml(value) {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

const output = process.argv[2];
if (!output) throw new Error('Informe um novo diretório para os documentos sintéticos.');
const directory = resolve(output);
await mkdir(directory);
const artifacts = [];
for (const category of ['CONTRATO_HONORARIOS', 'PROCURACAO', 'HIPOSSUFICIENCIA']) {
  for (const client of [person, company]) {
    const options = {
      issuedAt: new Date('2026-12-01T12:00:00Z'),
      ...(category === 'HIPOSSUFICIENCIA' ? {} : { office }),
      ...(category === 'CONTRATO_HONORARIOS' ? { contract } : {}),
    };
    const filename = `${category.toLowerCase()}-${client.type.toLowerCase()}`;
    const expected = [
      'Lívio Jurídico',
      '01/12/2026',
      ...(client === person
        ? ['PESSOA SINTÉTICA QA', '529.982.247-25', 'Rua Sintética Alfa', '24/05/1990']
        : [
            'EMPRESA SINTÉTICA QA LTDA.',
            '11.222.333/0001-81',
            'Rua Sintética Beta',
            'REPRESENTANTE SINTÉTICO QA',
            '870.919.947-01',
          ]),
      ...(category === 'HIPOSSUFICIENCIA'
        ? []
        : ['PROFISSIONAL SINTÉTICO QA', 'OAB/XX 00000', 'Endereço fictício do escritório']),
      ...(category === 'CONTRATO_HONORARIOS'
        ? [
            'QA-CT-0001',
            'QA-PROC-0001',
            'R$ 1.250,00',
            'R$ 750,00',
            'R$ 500,00',
            '15/01/2027',
            '15/02/2027',
          ]
        : []),
    ];
    const excluded =
      client === person
        ? ['EMPRESA SINTÉTICA QA LTDA.', '11.222.333/0001-81']
        : ['PESSOA SINTÉTICA QA', '529.982.247-25'];
    const [docx, pdf] = await Promise.all([
      generator.generate(category, client, options),
      generator.generatePdf(category, client, options),
    ]);
    const archive = await JSZip.loadAsync(docx, { checkCRC32: true });
    const documentXml = await archive.file('word/document.xml').async('string');
    const stylesXml = await archive.file('word/styles.xml').async('string');
    const docxText = [...documentXml.matchAll(/<w:t(?:\s[^>]+)?>([^<]+)<\/w:t>/g)]
      .map(([, value]) => decodeXml(value))
      .join(' ');
    checkContent(docxText, expected, excluded);
    assert.ok(stylesXml.includes('Courier New'), 'Fonte DOCX ausente');
    assert.equal(
      archive.file(/^word\/media\/.+/i).length,
      0,
      'DOCX incorporou mídia de outro escritório',
    );
    assert.match(documentXml, /<w:pgSz w:w="11906" w:h="16838"/);
    const pdfTask = pdfjs.getDocument({ data: Uint8Array.from(pdf), standardFontDataUrl });
    try {
      const file = await pdfTask.promise;
      const pages = [];
      const allText = [];
      for (let pageIndex = 1; pageIndex <= file.numPages; pageIndex++) {
        const page = await file.getPage(pageIndex);
        const viewport = page.getViewport({ scale: 1 });
        assert.ok(
          Math.abs(viewport.width - 595.28) < 0.01 && Math.abs(viewport.height - 841.89) < 0.01,
        );
        const { items, styles } = await page.getTextContent();
        const visible = items.filter((item) => 'str' in item && item.str.trim());
        assert.ok(visible.length > 0, `Página vazia: ${pageIndex}`);
        assert.ok(
          visible.every(
            ({ transform, width }) =>
              transform[4] >= 57 &&
              transform[4] + width <= viewport.width - 57 &&
              transform[5] >= 27 &&
              transform[5] < viewport.height,
          ),
        );
        allText.push(...visible.map(({ str }) => str));
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvasContext: canvas.getContext('2d'), canvas, viewport }).promise;
        const preview = canvas.toBuffer('image/png');
        await writeFile(join(directory, `${filename}-p${pageIndex}.png`), preview, { flag: 'wx' });
        pages.push({
          number: pageIndex,
          textRuns: visible.length,
          fonts: Object.values(styles).map(({ fontFamily }) => fontFamily),
          previewSha256: sha256(preview),
        });
      }
      checkContent(allText.join(' '), expected, excluded);
      artifacts.push({
        category,
        clientType: client.type,
        expected,
        excluded,
        docx: {
          bytes: docx.length,
          sha256: sha256(docx),
          fonts: ['Courier New'],
          zipCrcValidated: true,
        },
        pdf: { bytes: pdf.length, sha256: sha256(pdf), pages },
      });
    } finally {
      await pdfTask.destroy();
    }
    await writeFile(join(directory, `${filename}.docx`), docx, { flag: 'wx' });
    await writeFile(join(directory, `${filename}.pdf`), pdf, { flag: 'wx' });
  }
}
const proof = {
  node: process.version,
  execution: new Date().toISOString(),
  generatorSourceSha256: sha256(await readFile(source)),
  artifacts,
};
await writeFile(
  join(directory, 'documentos-geracao-prova.json'),
  `${JSON.stringify(proof, null, 2)}\n`,
  { flag: 'wx' },
);
console.log(JSON.stringify({ directory, samples: artifacts.length, files: artifacts.length * 2 }));
