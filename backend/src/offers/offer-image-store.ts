import { ServiceUnavailableException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';

/** The image store for offers. The bucket is public (D-71), so the app serves the file by its public URL. */
export const OFFER_IMAGE_STORE = Symbol('OFFER_IMAGE_STORE');

export interface OfferImageStore {
  upload(path: string, bytes: Uint8Array, mimeType: string): Promise<void>;
  remove(path: string): Promise<void>;
  publicUrl(path: string): string | null;
}

/** Supabase Storage with the server-side secret key (D-96). Without configuration every upload says so. */
export class SupabaseOfferImageStore implements OfferImageStore {
  constructor(
    private readonly client: SupabaseClient | null,
    private readonly bucket: string,
    private readonly projectUrl: string | null,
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
      throw new ServiceUnavailableException('The image could not be stored. Try again.');
    }
  }

  async remove(path: string): Promise<void> {
    await this.files().remove([path]);
  }

  publicUrl(path: string): string | null {
    if (!this.projectUrl) return null;
    return `${this.projectUrl.replace(/\/$/, '')}/storage/v1/object/public/${this.bucket}/${path}`;
  }
}
