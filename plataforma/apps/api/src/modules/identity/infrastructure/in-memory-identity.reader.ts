import type { IdentityReader } from '../application/identity-reader.port.js';

export const IDENTITY_READER_TOKEN = Symbol('IDENTITY_READER_TOKEN');

export class InMemoryIdentityReader implements IdentityReader {
  async findById(): Promise<null> {
    return null;
  }
}
