import { File, type FileHandle } from 'expo-file-system';

/**
 * Backup file layout: one line of JSON, then the raw bytes of each photo listed
 * in it, back to back. Photos are streamed, never all in memory at once.
 * Backups made before photos were included are just the JSON.
 */
export interface PackedPhoto {
  name: string;
  size: number;
}

const CHUNK = 1024 * 1024;
const NEWLINE = 10;

/** Let the UI breathe between synchronous file chunks. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function copyBytes(
  from: FileHandle,
  to: FileHandle,
  size: number,
): Promise<void> {
  let left = size;
  while (left > 0) {
    const bytes = from.readBytes(Math.min(CHUNK, left));
    if (bytes.length === 0) throw new Error('File ended early');
    to.writeBytes(bytes);
    left -= bytes.length;
    await pause();
  }
}

/** Write `json` (which must be a single line) and the photos into `target`. */
export async function packBackup(
  target: File,
  json: string,
  photos: { file: File; size: number }[],
): Promise<void> {
  target.create({ overwrite: true });
  const out = target.open();
  try {
    out.writeBytes(new TextEncoder().encode(photos.length > 0 ? `${json}\n` : json));
    for (const { file, size } of photos) {
      const input = file.open();
      try {
        await copyBytes(input, out, size);
      } finally {
        input.close();
      }
    }
  } finally {
    out.close();
  }
}

/** The JSON of a backup file, and where its photos start. */
export function readBackupHeader(file: File): { json: string; photosAt: number } {
  const input = file.open();
  try {
    const total = file.size;
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (length < total) {
      const bytes = input.readBytes(Math.min(CHUNK, total - length));
      if (bytes.length === 0) break;
      const end = bytes.indexOf(NEWLINE);
      chunks.push(end < 0 ? bytes : bytes.subarray(0, end));
      length += end < 0 ? bytes.length : end;
      if (end >= 0) break;
    }
    const all = new Uint8Array(length);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.length;
    }
    return {
      json: new TextDecoder().decode(all),
      photosAt: Math.min(length + 1, total),
    };
  } finally {
    input.close();
  }
}

/** Copy the packed photos out, each into the file `target` returns for it. */
export async function unpackPhotos(
  file: File,
  photosAt: number,
  photos: PackedPhoto[],
  target: (photo: PackedPhoto, index: number) => File,
): Promise<void> {
  if (photos.length === 0) return;
  const input = file.open();
  try {
    input.offset = photosAt;
    for (const [i, photo] of photos.entries()) {
      const dest = target(photo, i);
      dest.create({ overwrite: true });
      const out = dest.open();
      try {
        await copyBytes(input, out, photo.size);
      } finally {
        out.close();
      }
    }
  } finally {
    input.close();
  }
}
