import { describe, expect, it, vi } from 'vitest';
import { shareInFlight } from '../src/index';

describe('processamento editorial compartilhado', () => {
  it('compartilha chamadas simultâneas e permite nova tentativa após falha', async () => {
    let rejectRequest!: (error: Error) => void;
    const operation = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectRequest = reject;
          }),
      )
      .mockResolvedValueOnce(undefined);
    const process = shareInFlight(operation);
    const first = process();
    const second = process();
    expect(first).toBe(second);
    expect(operation).toHaveBeenCalledTimes(1);
    rejectRequest(new Error('indisponível'));
    await expect(first).rejects.toThrow('indisponível');
    await expect(process()).resolves.toBeUndefined();
    expect(operation).toHaveBeenCalledTimes(2);
  });
});
