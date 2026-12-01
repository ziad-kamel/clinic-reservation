import { ServiceUnavailableException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';

/** The file store for test results. The private bucket is reached only from the backend (card 3.4). */
export const TEST_RESULT_STORE = Symbol('TEST_RESULT_STORE');

export interface TestResultStore {
  upload(path: string, bytes: Uint8Array, mimeType: string): Promise<void>;
  remove(path: string): Promise<void>;
  signedUrl(path: string, seconds: number): Promise<string>;
}

/** Supabase Storage with the server-side secret key (D-96). Without configuration every call says so. */
export class SupabaseTestResultStore implements TestResultStore {
  constructor(
    private readonly client: SupabaseClient | null,
    private readonly bucket: string,
  ) {}

  private files() {
    if (!this.client) {
      throw new ServiceUnavailableException('File storage is not configured.');
    }
    return this.client.storage.from(this.bucket);
  }

  async upload(path: string, bytes: Uint8Array, mimeType: string): Promise<void> {
    const { error } = await this.files().upload(path, bytes, {
      contentType: mimeType,
      upsert: false,
    });
    if (error) {
      throw new ServiceUnavailableException('The file could not be stored. Try again.');
    }
  }

  async remove(path: string): Promise<void> {
    await this.files().remove([path]);
  }

  async signedUrl(path: string, seconds: number): Promise<string> {
    const { data, error } = await this.files().createSignedUrl(path, seconds);
    if (error || !data) {
      throw new ServiceUnavailableException('The file could not be opened. Try again.');
    }
    return data.signedUrl;
  }
}
