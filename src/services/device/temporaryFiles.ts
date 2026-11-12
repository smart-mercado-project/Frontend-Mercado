import { File } from 'expo-file-system';

/** Deletes a file the app made, ignoring one the system already removed. */
export function deleteQuietly(uri: string): void {
  try {
    const file = new File(uri);

    if (file.exists) file.delete();
  } catch {
    // A file the system already removed is as good as deleted.
  }
}
