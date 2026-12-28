import { describe, expect, it } from 'vitest';
import {
  formatCurrencyAmount,
  formatTriStateLabel,
  normalizePortugueseDecimalInput,
} from '../src/lib/tools-helpers';

describe('Utilitários do Orbyze Tools', () => {
  it('diferencia sim, não e não informado', () => {
    expect(formatTriStateLabel('yes')).toBe('Sim');
    expect(formatTriStateLabel('no')).toBe('Não');
    expect(formatTriStateLabel('unknown')).toBe('Não informado');
  });

  it('converte vírgula decimal em português sem mascarar notação ambígua', () => {
    expect(normalizePortugueseDecimalInput('2,50')).toBe('2.50');
    expect(normalizePortugueseDecimalInput(' 0,004 ')).toBe('0.004');
    expect(normalizePortugueseDecimalInput('1.234,56')).toBe('1.234,56');
  });

  it('formata valores em BRL e USD com duas casas', () => {
    expect(formatCurrencyAmount('32.00', 'BRL')).toBe('R$ 32,00');
    expect(formatCurrencyAmount('0.01', 'BRL')).toBe('R$ 0,01');
    expect(formatCurrencyAmount('16.00', 'USD')).toBe('US$ 16,00');
  });
});
