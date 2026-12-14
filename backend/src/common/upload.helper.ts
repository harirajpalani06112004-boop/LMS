import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer');

/**
 * Resolve and ensure temporary directory for streaming multipart uploads
 * without holding multi-gigabyte files in Node.js heap/RAM.
 */
export function getUploadTempDir(): string {
  const dir = path.join(os.tmpdir(), 'hadescore-lms-uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Multer diskStorage configuration with unlimited fileSize.
 * Prevents server out-of-memory crashes for multi-GB video/archive uploads.
 */
export function createDiskMulterOptions() {
  return {
    storage: multer.diskStorage({
      destination: (_req: any, _file: any, cb: (err: Error | null, dest: string) => void) => {
        cb(null, getUploadTempDir());
      },
      filename: (_req: any, file: any, cb: (err: Error | null, filename: string) => void) => {
        const ext = path.extname(file?.originalname || '') || '.bin';
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        cb(null, unique);
      },
    }),
    limits: {
      fileSize: Number.MAX_SAFE_INTEGER,
      fieldSize: 50 * 1024 * 1024,
    },
  };
}

/**
 * Multer memoryStorage configuration with unlimited fileSize
 * for small chunk relays or in-memory parsers (e.g., PPT/PDF text extraction).
 */
export function createMemoryMulterOptions() {
  return {
    storage: multer.memoryStorage(),
    limits: {
      fileSize: Number.MAX_SAFE_INTEGER,
      fieldSize: 50 * 1024 * 1024,
    },
  };
}

/**
 * Safely delete a temporary Multer disk file after cloud upload completes.
 */
export async function cleanupTempFile(file?: { path?: string } | null): Promise<void> {
  if (!file?.path) return;
  try {
    if (fs.existsSync(file.path)) {
      await fs.promises.unlink(file.path);
    }
  } catch {
    // Non-fatal cleanup failure
  }
}
