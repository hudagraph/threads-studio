interface MergeableItem {
  id: string;
  updatedAt?: string;
}

/**
 * Combines edits made while the local server was unavailable with the file on disk.
 * `baseIds` are the ids known before those edits, which tells a deletion made here
 * (id in base, gone from local) apart from an item added on disk (id not in base).
 */
export function mergePending<T extends MergeableItem>(
  disk: T[],
  local: T[],
  baseIds: string[]
): T[] {
  const base = new Set(baseIds);
  const diskById = new Map(disk.map((item) => [item.id, item]));
  const localIds = new Set(local.map((item) => item.id));

  const merged: T[] = [];
  for (const item of local) {
    const onDisk = diskById.get(item.id);
    const diskIsNewer = onDisk && (onDisk.updatedAt ?? '') >= (item.updatedAt ?? '');
    merged.push(diskIsNewer ? onDisk : item);
  }
  for (const item of disk) {
    if (!localIds.has(item.id) && !base.has(item.id)) merged.push(item);
  }
  return merged;
}
