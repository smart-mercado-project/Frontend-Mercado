import { migrateLocalDatabase } from '@/services/offline/localDatabase';
import { createLocalSnapshots } from '@/services/offline/localSnapshots';
import type { LocalSnapshots } from '@/services/offline/localStoreTypes';
import { createNodeSqliteDatabase } from '@/services/offline/testing/nodeSqliteDatabase';

const units: LocalSnapshots['measurementUnits'] = [
  { code: 'KG', symbol: 'kg', dimension: 'MASS' },
  { code: 'L', symbol: 'L', dimension: 'VOLUME' },
];

async function setup() {
  const db = createNodeSqliteDatabase();
  const clock = { time: 1_000 };

  await migrateLocalDatabase(db);

  return {
    db,
    clock,
    snapshots: createLocalSnapshots(db, () => clock.time),
  };
}

describe('createLocalSnapshots', () => {
  it('reads undefined for a key never saved', async () => {
    const { snapshots } = await setup();

    expect(await snapshots.read('measurementUnits')).toBeUndefined();
  });

  it('saves and reads a value with the time it was saved', async () => {
    const { snapshots } = await setup();

    await snapshots.save('measurementUnits', units);

    expect(await snapshots.read('measurementUnits')).toEqual({
      value: units,
      savedAt: 1_000,
    });
  });

  it('replaces the value and the time when saved again', async () => {
    const { snapshots, clock, db } = await setup();

    await snapshots.save('measurementUnits', units);
    clock.time = 2_000;
    await snapshots.save('measurementUnits', [units[0]]);

    expect(await snapshots.read('measurementUnits')).toEqual({
      value: [units[0]],
      savedAt: 2_000,
    });
    expect(await db.getAllAsync('SELECT key FROM snapshots', [])).toHaveLength(
      1,
    );
  });

  it('keeps keys apart', async () => {
    const { snapshots } = await setup();

    await snapshots.save('measurementUnits', units);
    await snapshots.save('itemHistory', []);
    await snapshots.remove('itemHistory');

    expect(await snapshots.read('itemHistory')).toBeUndefined();
    expect((await snapshots.read('measurementUnits'))?.value).toEqual(units);
  });

  it('tells a stored null session from one never saved', async () => {
    const { snapshots } = await setup();

    expect(await snapshots.read('activeSession')).toBeUndefined();

    await snapshots.save('activeSession', null);

    expect(await snapshots.read('activeSession')).toEqual({
      value: null,
      savedAt: 1_000,
    });
  });

  it('reads a corrupt row as undefined', async () => {
    const { snapshots, db } = await setup();

    await db.runAsync(
      'INSERT INTO snapshots (key, value, saved_at) VALUES (?, ?, ?)',
      ['shoppingLists', '{not json', 1],
    );

    expect(await snapshots.read('shoppingLists')).toBeUndefined();
  });

  it('removes a key that does not exist without failing', async () => {
    const { snapshots } = await setup();

    await expect(snapshots.remove('shoppingLists')).resolves.toBeUndefined();
  });
});
