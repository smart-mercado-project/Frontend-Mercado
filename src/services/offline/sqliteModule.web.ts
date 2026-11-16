/**
 * Stands in for expo-sqlite in the web bundle.
 *
 * Its web build runs SQLite as WebAssembly, which this project's Metro config
 * does not load, so bundling it for web fails. The offline queue is for the
 * phone in the store: `isOfflineQueueEnabled` is false on web, so nothing
 * there opens a database. Metro swaps this file in, as it does the ads stub.
 */
export async function openDatabaseAsync(): Promise<never> {
  throw new Error('The local database is not available on the web.');
}
