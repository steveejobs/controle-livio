import {
  parseClassifiedIdentificationText,
  type IdentificationData,
} from './identification-reader';

type OpticalReading = { text: string; confidence: number };
type Segmentation = 'block' | 'automatic';

function hasIdentityField(fields: IdentificationData) {
  return Boolean(fields.name || fields.cpf || fields.rg);
}

function missingLabeledCpf(text: string, fields: IdentificationData) {
  return (
    !fields.cpf &&
    /^\s*(?:CPF\b|N[ÚU]MERO DE INSCRI[CÇ][ÃA]O\b|REGISTRO GERAL\s*[-/]\s*CPF\b)/im.test(text)
  );
}

type Evidence = { fields: IdentificationData; conflicts: Array<keyof IdentificationData> };

function reconcile(original: Evidence, alternative: Evidence) {
  const fields = { ...original.fields, ...alternative.fields };
  const conflicts = new Set([...original.conflicts, ...alternative.conflicts]);
  for (const key of Object.keys(alternative.fields) as Array<keyof IdentificationData>) {
    const before = original.fields[key];
    const after = alternative.fields[key];
    if (!before || before === after) continue;
    if (key === 'name' && before.toUpperCase() === after?.toUpperCase()) continue;
    conflicts.add(key);
  }
  for (const key of conflicts) delete fields[key];
  return { fields, conflicts: [...conflicts] };
}

export async function readIdentificationWithFallback<Image>(
  image: Image,
  recognize: (image: Image, mode: Segmentation) => Promise<OpticalReading>,
  orient: (mode: 'deskew' | 'rotate') => Promise<Image[]>,
  isCurrent = () => true,
  parse = parseClassifiedIdentificationText,
) {
  const read = async (
    source: Image,
    mode: Segmentation,
    attempt: 'original' | 'automatic' | 'deskewed' | 'rotated',
  ) => {
    const optical = await recognize(source, mode);
    const interpretation = parse(optical.text);
    return {
      ...optical,
      ...interpretation,
      attempt,
      conflicts: interpretation.conflicts ?? [],
    };
  };
  const first = await read(image, 'block', 'original');
  if (!isCurrent()) return undefined;
  if (first.kind === 'UNSUPPORTED' || first.conflicts.includes('cpf')) return first;
  const beganWithIdentity = hasIdentityField(first.fields);
  const earlyDeskew = beganWithIdentity && first.confidence < 88;
  let best = first;
  let orientedImage = image;

  if (earlyDeskew) {
    const [corrected] = await orient('deskew').catch(() => []);
    if (!isCurrent()) return undefined;
    if (corrected !== undefined) {
      const candidate = await read(corrected, 'block', 'deskewed');
      if (!isCurrent()) return undefined;
      if (candidate.kind === 'UNSUPPORTED') return candidate;
      if (
        candidate.conflicts.includes('cpf') ||
        (first.fields.cpf && candidate.fields.cpf && first.fields.cpf !== candidate.fields.cpf)
      )
        return { ...candidate, ...reconcile(first, candidate) };
      if (Object.keys(candidate.fields).length > Object.keys(first.fields).length) {
        best = candidate;
        orientedImage = corrected;
      }
    }
  }

  if (best.conflicts.includes('cpf')) return best;
  if (hasIdentityField(best.fields) && !missingLabeledCpf(best.text, best.fields)) return best;

  const automatic = await read(orientedImage, 'automatic', 'automatic');
  if (!isCurrent()) return undefined;
  if (automatic.kind === 'UNSUPPORTED') return automatic;
  if (hasIdentityField(automatic.fields)) {
    best = { ...automatic, ...reconcile(best, automatic) };
    if (best.conflicts.includes('cpf')) return best;
    if (
      !missingLabeledCpf(automatic.text, best.fields) &&
      !missingLabeledCpf(first.text, best.fields)
    )
      return best;
  }
  if (earlyDeskew) return best;

  const adjustments = beganWithIdentity
    ? ([['deskew', 'deskewed']] as const)
    : ([
        ['deskew', 'deskewed'],
        ['rotate', 'rotated'],
      ] as const);
  for (const [mode, attempt] of adjustments) {
    const alternatives = await orient(mode).catch(() => []);
    if (!isCurrent()) return undefined;
    for (const alternative of alternatives) {
      const candidate = await read(alternative, 'block', attempt);
      if (!isCurrent()) return undefined;
      if (candidate.kind === 'UNSUPPORTED') return candidate;
      if (candidate.conflicts.includes('cpf'))
        return { ...candidate, ...reconcile(best, candidate) };
      if (!hasIdentityField(candidate.fields)) continue;
      const merged = reconcile(best, candidate);
      best = { ...candidate, ...merged };
      if (!missingLabeledCpf(candidate.text, best.fields)) return best;
    }
  }
  return best;
}
