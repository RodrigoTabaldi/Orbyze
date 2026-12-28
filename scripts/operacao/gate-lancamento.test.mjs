import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verificarLancamento } from './gate-lancamento.mjs';

test('T3 relata simultaneamente falta de credenciais e conteúdo editorial', () => {
  const pendencias = verificarLancamento({}, { editorialPublicado: 0, demonstracao: 2 });
  assert.ok(pendencias.some((item) => item.includes('Credenciais')));
  assert.ok(pendencias.some((item) => item.includes('conteúdo editorial')));
  assert.ok(pendencias.some((item) => item.includes('demonstração')));
});

test('falha fechada quando o banco não pode ser verificado', () => {
  assert.ok(verificarLancamento({}, null).some((item) => item.includes('banco de destino')));
});

test('servidor de teste e ausência de ensaio bloqueiam mesmo com credenciais', () => {
  const pendencias = verificarLancamento(
    { SMTP_HOST: 'mailpit', SMTP_USER: 'user', SMTP_PASSWORD: 'secret' },
    { editorialPublicado: 1, demonstracao: 0 },
  );
  assert.ok(pendencias.some((item) => item.includes('teste')));
  assert.ok(pendencias.some((item) => item.includes('validação integrada')));
});
