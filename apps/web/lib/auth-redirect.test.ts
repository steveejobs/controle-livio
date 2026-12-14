import { describe, expect, it } from 'vitest';
import { authenticationDestination, previewAuthAccessUrl } from './auth-redirect';

describe('destino após autenticação', () => {
  it('mantém destinos internos e rejeita redirecionamentos para outra origem', () => {
    const origin = 'https://livio.example.com';
    expect(authenticationDestination('/reset-password', origin)).toBe('/reset-password');
    expect(authenticationDestination(null, origin)).toBe('/');
    expect(authenticationDestination('//attacker.example', origin)).toBeUndefined();
    expect(authenticationDestination('/\\attacker.example', origin)).toBeUndefined();
    expect(authenticationDestination('https://attacker.example', origin)).toBeUndefined();
    expect(authenticationDestination('javascript:alert(1)', origin)).toBeUndefined();
  });
});

it('sends the preview access record only through its own protected deployment', () => {
  const host = 'livio-web-private-preview.vercel.app';
  expect(previewAuthAccessUrl(`https://${host}`, host)).toBe(`https://${host}/v1/auth/access`);
  expect(previewAuthAccessUrl('https://another-preview.vercel.app', host)).toBeUndefined();
  expect(previewAuthAccessUrl(`http://${host}`, host)).toBeUndefined();
  expect(previewAuthAccessUrl(`https://${host}`, undefined)).toBeUndefined();
  expect(previewAuthAccessUrl('https://outside.example', 'outside.example')).toBeUndefined();
});
