import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { compareFields } from './identity-corpus.mjs';
import { estimateIdentificationSkew } from '../../apps/web/features/clients/identification-reader-image.ts';
import { readIdentificationWithFallback } from '../../apps/web/features/clients/identification-reader-ocr.ts';
import { parseIdentificationText } from '../../apps/web/features/clients/identification-reader.ts';

const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { PSM } = require('tesseract.js');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

function rotate(image, degrees) {
  const angle = (degrees * Math.PI) / 180;
  const sin = Math.abs(Math.sin(angle));
  const cos = Math.abs(Math.cos(angle));
  const maxSide = Math.max(image.width, image.height);
  const scale = Math.min(1, 1800 / maxSide);
  const width = image.width * scale;
  const height = image.height * scale;
  const canvas = createCanvas(
    Math.ceil(width * cos + height * sin),
    Math.ceil(height * cos + width * sin),
  );
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  return canvas;
}

function createFixture(fixture) {
  const lines = fixture.text.split('\n');
  const spaced = fixture.layout === 'spaced';
  const twoSides = fixture.layout === 'twoSides';
  const canvas = createCanvas(1500, 180 + lines.length * 92 + (twoSides ? 100 : 0));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = spaced ? '#edf2f2' : '#f7f2e6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#223344';
  ctx.font = 'bold 28px Arial';
  ctx.fillText('AMOSTRA FICTICIA PARA ENSAIO • SEM VALIDADE', 55, 54);
  ctx.fillStyle = '#182025';
  lines.forEach((line, index) => {
    ctx.font = index === 0 ? 'bold 39px Arial' : spaced ? '41px Verdana' : '44px Arial';
    const afterTurn = twoSides && index >= 3;
    ctx.fillText(
      line,
      spaced && index % 2 === 1 ? 150 : 55,
      143 + 92 * index + (afterTurn ? 100 : 0),
    );
  });
  if (fixture.degradation === 'reflection') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(285, 189, 630, 65);
  }
  if (fixture.degradation === 'lowResolution') {
    const small = createCanvas(490, Math.round((canvas.height * 490) / canvas.width));
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    return small.toBuffer('image/jpeg', 34);
  }
  const oriented = fixture.angle ? rotate(canvas, fixture.angle) : canvas;
  return oriented.toBuffer('image/png');
}

async function orientationBuffers(bytes, mode) {
  const image = await loadImage(bytes);
  if (mode === 'rotate') {
    const angles = image.width < image.height ? [-90, 90] : [180];
    return { angles, images: angles.map((angle) => rotate(image, angle).toBuffer('image/png')) };
  }
  const scale = Math.min(1, 320 / Math.max(image.width, image.height));
  const sample = createCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
  const ctx = sample.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, sample.width, sample.height);
  ctx.drawImage(image, 0, 0, sample.width, sample.height);
  const angle = estimateIdentificationSkew(
    ctx.getImageData(0, 0, sample.width, sample.height).data,
    sample.width,
    sample.height,
  );
  return {
    angles: [angle],
    images: angle === 0 ? [] : [rotate(image, -angle).toBuffer('image/png')],
  };
}

function createRecognition(worker) {
  return async (buffer, mode) => {
    await worker.setParameters({
      tessedit_pageseg_mode: mode === 'automatic' ? PSM.AUTO : PSM.SINGLE_BLOCK,
    });
    const { data } = await worker.recognize(buffer);
    return { text: data.text, confidence: data.confidence };
  };
}

export async function evaluateIdentityFixture(worker, fixture, bytes, firstReading) {
  const recognize = createRecognition(worker);
  const baselineStarted = performance.now();
  const original = firstReading ?? (await recognize(bytes, 'block'));
  const generic = (text) => ({ kind: 'UNKNOWN', fields: parseIdentificationText(text) });
  const originalFields = generic(original.text).fields;
  const baseline = {
    ...original,
    attempt: 'original',
    fields: compareFields(fixture.expected, originalFields),
    milliseconds: original.milliseconds ?? Math.round(performance.now() - baselineStarted),
  };
  const adaptive = [];
  for (const interpret of [generic, undefined]) {
    const angles = {};
    const started = performance.now();
    const reading = await readIdentificationWithFallback(
      bytes,
      recognize,
      async (mode) => {
        const oriented = await orientationBuffers(bytes, mode);
        angles[mode] = oriented.angles;
        return oriented.images;
      },
      undefined,
      interpret,
    );
    adaptive.push({
      ...reading,
      fields: compareFields(fixture.expected, reading.fields),
      angles,
      milliseconds: Math.round(performance.now() - started),
    });
  }
  return { A: baseline, B: adaptive[0], C: adaptive[1] };
}

export async function runIdentityEvaluation(worker, output, fixturePath) {
  const fixtureData = await readFile(new URL(fixturePath, import.meta.url));
  const fixtures = JSON.parse(fixtureData);
  const rows = [];
  for (const fixture of fixtures) {
    const bytes = createFixture(fixture);
    const extension = fixture.degradation === 'lowResolution' ? 'jpg' : 'png';
    await writeFile(join(output, `${fixture.id}.${extension}`), bytes, { flag: 'wx' });
    rows.push({
      ...fixture,
      bytes: bytes.length,
      imageSha256: digest(bytes),
      ...(await evaluateIdentityFixture(worker, fixture, bytes)),
    });
  }
  return { fixturesSha256: digest(fixtureData), rows };
}
