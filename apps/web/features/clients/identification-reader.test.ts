import { describe, expect, it } from 'vitest';
import {
  parseClassifiedIdentificationText,
  parseIdentificationText,
} from './identification-reader';

describe('leitura de dados de documento', () => {
  it('preserves the valid CPF from stage 5.5-R when its digits are recognized exactly', () => {
    expect(parseIdentificationText('CPF: 87091994701').cpf).toBe('87091994701');
  });
  it('does not invent the digit seven from the observed optical slash confusion', () => {
    expect(parseIdentificationText('CPF: 8/091994701').cpf).toBeUndefined();
    expect(parseIdentificationText('CPF: 529.982.247-25').cpf).toBe('52998224725');
    expect(parseIdentificationText('CPF: 529.982.247-26').cpf).toBeUndefined();
  });
  it.each([
    ['RG: MG-1234567\nSSP/MG', 'MG-1234567'],
    ['CPF: 529.982.247-25\nRG: 12.345.678-X', '12.345.678-X'],
    ['REGISTRO GERAL\n1234567\nSSP/MA', '1234567'],
    ['RG:\nSSP/MA', undefined],
    ['RG:\nILEGIVEL', undefined],
  ])('preserva o número ou ausência em %s', (text, expected) => {
    expect(parseIdentificationText(text).rg).toBe(expected);
  });
  it('extrai nome, CPF, RG, órgão expedidor e nascimento de linhas rotuladas', () => {
    expect(
      parseIdentificationText(`
      REPUBLICA FEDERATIVA DO BRASIL
      NOME
      MARIA DA SILVA SOUZA
      RG: 123456789
      SSP/MA
      CPF: 529.982.247-25
      DATA DE NASCIMENTO
      24/05/1990
    `),
    ).toEqual({
      name: 'MARIA DA SILVA SOUZA',
      cpf: '52998224725',
      rg: '123456789',
      issuingAuthority: 'SSP/MA',
      birthDate: '1990-05-24',
    });
  });

  it('aceita nome e documento na mesma linha e descarta data impossível', () => {
    expect(
      parseIdentificationText('NOME: ANA PEREIRA\nREGISTRO GERAL 1234567\nNASCIMENTO 31/02/1990'),
    ).toEqual({
      name: 'ANA PEREIRA',
      rg: '1234567',
    });
  });

  it('não inventa valores quando o texto não identifica campos', () => {
    expect(parseIdentificationText('DOCUMENTO SEM TEXTO LEGÍVEL')).toEqual({});
  });

  it('não interpreta o órgão expedidor como número de RG quando o número está ilegível', () => {
    expect(parseIdentificationText('NOME: ANA PEREIRA\nRG:\nSSP/MA\nCPF: 529.982.247-25')).toEqual({
      name: 'ANA PEREIRA',
      cpf: '52998224725',
      issuingAuthority: 'SSP/MA',
    });
  });

  it('encontra o CPF rotulado depois de uma menção a CPF no título', () => {
    expect(
      parseIdentificationText('CARTÃO DO CPF\nNOME: PESSOA SINTÉTICA\nCPF: 529.982.247-25'),
    ).toEqual({
      name: 'PESSOA SINTÉTICA',
      cpf: '52998224725',
    });
  });

  it('não troca a linha de naturalidade ou a data de expedição por campos vazios', () => {
    expect(
      parseIdentificationText(
        'NOME:\nNATURALIDADE: LUGAR FICTÍCIO\nNASCIMENTO:\nDATA DE EXPEDIÇÃO: 24/05/2020',
      ),
    ).toEqual({});
  });

  it('omite CPF ambíguo quando há dois valores válidos distintos', () => {
    expect(parseIdentificationText('CPF: 529.982.247-25\nCPF: 870.919.947-01')).toEqual({});
  });
});

describe('leitura por tipo de identificação', () => {
  it('usa o campo CPF combinado da CIN sem reaproveitar o número como RG', () => {
    expect(
      parseClassifiedIdentificationText(
        'CARTEIRA DE IDENTIDADE NACIONAL\nNOME / NAME\nPESSOA FICTÍCIA\nREGISTRO GERAL - CPF / PERSONAL NUMBER\n111.444.777-35',
      ),
    ).toEqual({ kind: 'CIN', fields: { name: 'PESSOA FICTÍCIA', cpf: '11144477735' } });
  });

  it('reconhece rótulos numerados da CNH sem converter registro ou validade', () => {
    expect(
      parseClassifiedIdentificationText(
        'CARTEIRA NACIONAL DE HABILITAÇÃO\n2. NOME E SOBRENOME\nPESSOA FICTÍCIA\n3. DATA, LOCAL E UF DE NASCIMENTO: 11/02/1989\nREGISTRO CNH: 11144477735\nVALIDADE: 04/09/2031',
      ),
    ).toEqual({ kind: 'CNH', fields: { name: 'PESSOA FICTÍCIA', birthDate: '1989-02-11' } });
  });

  it('valida número de inscrição somente com cabeçalho de CPF', () => {
    const line = 'NÚMERO DE INSCRIÇÃO: 111.444.777-35';
    expect(parseClassifiedIdentificationText(line).fields).toEqual({});
    expect(parseClassifiedIdentificationText(`CARTÃO DO CPF\n${line}`)).toEqual({
      kind: 'CPF',
      fields: { cpf: '11144477735' },
    });
    expect(
      parseClassifiedIdentificationText('CARTÃO DO CPF\nNÚMERO DE INSCRIÇÃO: 111.444.777-34')
        .fields,
    ).toEqual({});
  });

  it.each(['COMPROVANTE DE INSCRIÇÃO NO CPF', 'COMPROVANTE DE INSCRIÇÃO CPF'])(
    'lê os campos do comprovante da Receita (%s)',
    (heading) => {
      expect(
        parseClassifiedIdentificationText(
          `${heading}\nNúmero 111.444.777-35\nNome: Pessoa Fictícia\nNascimento: 11/02/1989`,
        ),
      ).toEqual({
        kind: 'CPF',
        fields: { cpf: '11144477735', name: 'Pessoa Fictícia', birthDate: '1989-02-11' },
      });
    },
  );

  it('lê o documento de identidade na CNH sem aproveitar o número de registro da habilitação', () => {
    expect(
      parseClassifiedIdentificationText(
        'CARTEIRA NACIONAL DE HABILITAÇÃO\nREGISTRO CNH: 01234567890\nDOC. IDENTIDADE: 9876543\nSSP/DF',
      ),
    ).toEqual({ kind: 'CNH', fields: { rg: '9876543', issuingAuthority: 'SSP/DF' } });
    expect(
      parseClassifiedIdentificationText(
        'CARTEIRA NACIONAL DE HABILITAÇÃO\nDOC. IDENTIDADE:\nREGISTRO CNH: 01234567890',
      ).fields,
    ).toEqual({});
  });

  it('ignora pontuação espúria quando os onze dígitos e os verificadores estão presentes', () => {
    expect(parseClassifiedIdentificationText('CPF: 111.444./777-35').fields).toEqual({
      cpf: '11144477735',
    });
    expect(parseClassifiedIdentificationText('CPF: 8/091994701').fields).toEqual({});
    expect(parseClassifiedIdentificationText('CPF: 123.456.7/789-09').fields).toEqual({});
  });

  it('não substitui o nome civil pelo nome social', () => {
    expect(
      parseClassifiedIdentificationText(
        'CARTEIRA DE IDENTIDADE NACIONAL\nNOME SOCIAL: PESSOA FICTÍCIA',
      ).fields,
    ).toEqual({});
  });

  it.each(['CARTÃO CNPJ', 'CONTRATO DE TESTE', 'PROCURAÇÃO DE TESTE', 'COMPROVANTE DE RESIDÊNCIA'])(
    'não sugere partes de documento fora do contrato da captura (%s)',
    (heading) => {
      expect(
        parseClassifiedIdentificationText(`${heading}\nNOME: PESSOA FICTÍCIA\nCPF: 111.444.777-35`),
      ).toEqual({ kind: 'UNSUPPORTED', fields: {} });
    },
  );
});
