import { Directory, File, Paths } from 'expo-file-system';

/** Where progress photos live. A function: the path isn't known on web. */
export const photoDir = (): Directory => new Directory(Paths.document, 'progress');

const fileName = (uri: string): string => uri.slice(uri.lastIndexOf('/') + 1);

/**
 * The file behind a stored photo. Resolved by name, because the absolute path
 * saved with it goes stale when iOS moves the app's folder on an update.
 */
export function photoFile(storedUri: string): File {
  return new File(photoDir(), fileName(storedUri));
}

/** An unused file in the photo folder, which is created if needed. */
export function newPhotoFile(suffix = ''): File {
  photoDir().create({ intermediates: true, idempotent: true });
  return new File(photoDir(), `photo_${Date.now()}${suffix}.jpg`);
}

/** Delete a photo's file. A missing one is fine: the row is what matters. */
export function deletePhotoFile(storedUri: string): void {
  try {
    const file = photoFile(storedUri);
    if (file.exists) file.delete();
  } catch {
    // Leaves an orphaned file behind; nothing the user could act on.
  }
}
