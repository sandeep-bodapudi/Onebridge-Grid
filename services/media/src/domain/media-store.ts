import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface MediaStore {
  save(storageKey: string, buffer: Buffer): Promise<void>;
  read(storageKey: string): Promise<Buffer>;
  exists(storageKey: string): Promise<boolean>;
  delete(storageKey: string): Promise<void>;
}

export class LocalDiskMediaStore implements MediaStore {
  constructor(private readonly baseDir: string) {}

  private resolvePath(storageKey: string): string {
    // Prevent directory traversal
    const safeSegments = storageKey.split('/').filter((s) => s !== '..' && s !== '.' && Boolean(s));
    return path.join(this.baseDir, ...safeSegments);
  }

  async save(storageKey: string, buffer: Buffer): Promise<void> {
    const fullPath = this.resolvePath(storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
  }

  async read(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolvePath(storageKey);
    return fs.readFile(fullPath);
  }

  async exists(storageKey: string): Promise<boolean> {
    const fullPath = this.resolvePath(storageKey);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = this.resolvePath(storageKey);
    try {
      await fs.unlink(fullPath);
    } catch {
      // Ignored if file does not exist
    }
  }
}
