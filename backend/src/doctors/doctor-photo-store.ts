import { ServiceUnavailableException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';

/** The photo store for doctors. The bucket is public, like offer images (D-211), so the app uses the public URL. */
export const DOCTOR_PHOTO_STORE = Symbol('DOCTOR_PHOTO_STORE');

export interface DoctorPhotoStore {
  upload(path: string, bytes: Uint8Array, mimeType: string): Promise<void>;
  remove(path: string): Promise<void>;
  publicUrl(path: string | null): string | null;
}

/** Supabase Storage with the server-side secret key (D-96). Without configuration every upload says so. */
export class SupabaseDoctorPhotoStore implements DoctorPhotoStore {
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
      throw new ServiceUnavailableException('The photo could not be stored. Try again.');
    }
  }

  async remove(path: string): Promise<void> {
    await this.files().remove([path]);
  }

  publicUrl(path: string | null): string | null {
    if (!path || !this.projectUrl) return null;
    return `${this.projectUrl.replace(/\/$/, '')}/storage/v1/object/public/${this.bucket}/${path}`;
  }
}
