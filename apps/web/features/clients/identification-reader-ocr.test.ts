import { describe, expect, it, vi } from 'vitest';
import { estimateIdentificationSkew } from './identification-reader-image';
import { readIdentificationWithFallback } from './identification-reader-ocr';

const optical = (text: string) => ({ text, confidence: 92 });

describe('fallback do OCR', () => {
  it('preserva a primeira leitura com campo de identidade', async () => {
    const recognize = vi.fn().mockResolvedValue(optical('CPF: 111.444.777-35'));
    const deskew = vi.fn();
    await expect(
      readIdentificationWithFallback('original', recognize, deskew),
    ).resolves.toMatchObject({ fields: { cpf: '11144477735' }, attempt: 'original' });
    expect(recognize).toHaveBeenCalledExactlyOnceWith('original', 'block');
    expect(deskew).not.toHaveBeenCalled();
  });

  it('tenta segmentação automática e suprime divergência entre leituras', async () => {
    const recognize = vi
      .fn()
      .mockResolvedValueOnce(optical('NASCIMENTO: 01/09/1980'))
      .mockResolvedValueOnce(optical('NOME: PESSOA FICTÍCIA\nNASCIMENTO: 02/09/1980'));
    const deskew = vi.fn();
    await expect(
      readIdentificationWithFallback('original', recognize, deskew),
    ).resolves.toMatchObject({
      fields: { name: 'PESSOA FICTÍCIA' },
      conflicts: ['birthDate'],
      attempt: 'automatic',
    });
    expect(recognize).toHaveBeenNthCalledWith(2, 'original', 'automatic');
    expect(deskew).not.toHaveBeenCalled();
  });

  it('tenta corrigir inclinação apenas após as duas leituras sem campo principal', async () => {
    const recognize = vi
      .fn()
      .mockResolvedValueOnce(optical('IMAGEM ILEGÍVEL'))
      .mockResolvedValueOnce(optical('IMAGEM ILEGÍVEL'))
      .mockResolvedValueOnce(optical('RG: MG-1234567\nCPF: 111.444.777-35'));
    const deskew = vi.fn().mockResolvedValue(['corrigida']);
    await expect(
      readIdentificationWithFallback('original', recognize, deskew),
    ).resolves.toMatchObject({
      fields: { rg: 'MG-1234567', cpf: '11144477735' },
      attempt: 'deskewed',
    });
    expect(deskew).toHaveBeenCalledOnce();
    expect(recognize).toHaveBeenNthCalledWith(3, 'corrigida', 'block');
  });

  it('endireita o RG quando duas leituras continuam sem o CPF rotulado', async () => {
    const incomplete = 'CARTEIRA DE IDENTIDADE\nNOME: pESSOA SINTÉTICA\nCPF: 123.456.789-0º';
    const recognize = vi
      .fn()
      .mockResolvedValueOnce(optical(incomplete))
      .mockResolvedValueOnce(optical(incomplete))
      .mockResolvedValueOnce(
        optical('CARTEIRA DE IDENTIDADE\nNOME: PESSOA SINTÉTICA\nCPF: 123.456.789-09'),
      );
    const orient = vi.fn().mockResolvedValue(['corrigida']);

    await expect(
      readIdentificationWithFallback('original', recognize, orient),
    ).resolves.toMatchObject({
      fields: { name: 'PESSOA SINTÉTICA', cpf: '12345678909' },
      conflicts: [],
      attempt: 'deskewed',
    });
    expect(orient).toHaveBeenCalledExactlyOnceWith('deskew');
    expect(recognize).toHaveBeenNthCalledWith(3, 'corrigida', 'block');
  });

  it('marca CPF divergente mesmo quando a imagem endireitada recupera mais campos', async () => {
    const recognize = vi
      .fn()
      .mockResolvedValueOnce({ text: 'CPF: 111.444.777-35', confidence: 80 })
      .mockResolvedValue(optical('CPF: 123.456.789-09\nNOME: PESSOA FICTÍCIA'));
    const orient = vi.fn().mockResolvedValue(['corrigida']);

    const result = await readIdentificationWithFallback('original', recognize, orient);

    expect(result).toMatchObject({ fields: { name: 'PESSOA FICTÍCIA' }, conflicts: ['cpf'] });
    expect(result?.fields.cpf).toBeUndefined();
    expect(recognize).toHaveBeenCalledTimes(2);
  });

  it('evita trabalho e sugestões após descarte da imagem', async () => {
    const recognize = vi.fn().mockResolvedValue(optical('IMAGEM ILEGÍVEL'));
    const deskew = vi.fn();
    await expect(
      readIdentificationWithFallback('original', recognize, deskew, () => false),
    ).resolves.toBeUndefined();
    expect(recognize).toHaveBeenCalledOnce();
    expect(deskew).not.toHaveBeenCalled();
  });

  it('não usa uma segunda leitura para escolher entre dois CPFs distintos', async () => {
    const recognize = vi
      .fn()
      .mockResolvedValue(optical('CPF: 111.444.777-35\nCPF: 123.456.789-09'));
    const orient = vi.fn();
    await expect(
      readIdentificationWithFallback('original', recognize, orient),
    ).resolves.toMatchObject({ fields: {}, conflicts: ['cpf'], attempt: 'original' });
    expect(recognize).toHaveBeenCalledOnce();
    expect(orient).not.toHaveBeenCalled();
  });
});

describe('inclinação de linhas', () => {
  it.each([0, -12, 9, 16])('mede texto com inclinação de %d graus', (angle) => {
    const width = 220;
    const height = 180;
    const raster = new Uint8ClampedArray(width * height * 4).fill(255);
    const slope = Math.tan((angle * Math.PI) / 180);
    for (const baseline of [46, 72, 102, 128]) {
      for (let x = 18; x < width - 18; x++) {
        if (x % 11 >= 7) continue;
        const y = Math.round(baseline + (x - width / 2) * slope);
        const offset = (y * width + x) * 4;
        raster.fill(15, offset, offset + 3);
      }
    }
    expect(Math.abs(estimateIdentificationSkew(raster, width, height) - angle)).toBeLessThan(2);
  });

  it('não transforma documento vazio', () => {
    expect(
      estimateIdentificationSkew(new Uint8ClampedArray(300 * 300 * 4).fill(255), 300, 300),
    ).toBe(0);
  });
});
