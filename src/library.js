export const empty = () => ({ watch_history: [], favorites: [], collections: [] });
export const libraryKey = id => 'nero3:library:' + (id || 'guest');
export const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);

export function validate(row) {
  if (!row) return empty();
  const { watch_history, favorites, collections } = row;
  const entries = list => Array.isArray(list) && list.every(x => x?.key && x.item?.id);
  if (!entries(watch_history) || !entries(favorites) || !Array.isArray(collections)
      || !collections.every(c => c?.id && entries(c.items))) throw Error('Biblioteca inválida');
  return { watch_history, favorites, collections };
}

// Aplica somente as mudanças desde a última cópia confirmada pelo servidor.
function reconcile(base, local, remote, field = 'key') {
  const index = items => new Map(items.map(item => [item[field], item]));
  const before = index(base), current = index(local), result = index(remote);
  for (const id of before.keys()) if (!current.has(id)) result.delete(id);
  for (const [id, entry] of current) {
    const old = before.get(id), other = result.get(id);
    if (equal(old, entry)) continue;
    if (field === 'id' && old) {
      if (other) result.set(id, { ...other, items: reconcile(old.items, entry.items, other.items) });
    } else if (!other || !entry.updatedAt || entry.updatedAt >= other.updatedAt) {
      result.set(id, entry);
    }
  }
  return [...result.values()];
}

export function merge(base, local, remote) {
  return {
    favorites: reconcile(base.favorites,local.favorites,remote.favorites),
    collections: reconcile(base.collections,local.collections,remote.collections,'id'),
    watch_history: reconcile(base.watch_history,local.watch_history,remote.watch_history)
      .sort((a,b) => b.updatedAt-a.updatedAt).slice(0,40)
  };
}

export async function syncLibrary(client, id, snapshot, active) {
  for (let attempt=0; attempt<3 && active(); attempt++) {
    const table = () => client.from('user_library');
    const {data,error} = await table().select('favorites,collections,watch_history,updated_at')
      .eq('user_id',id).maybeSingle();
    if (error) throw error;
    const server = validate(data);
    const desired = merge(snapshot.base,snapshot.value,server);
    if (equal(server,desired) || !active()) return server;
    const updated_at = new Date(Math.max(Date.now(), data ? Date.parse(data.updated_at)+1 : 0)).toISOString();
    const values = {...desired, updated_at};
    // Se outro aparelho gravou antes, releia a versão e reaplique as mudanças.
    const write = data
      ? table().update(values).eq('user_id',id).eq('updated_at',data.updated_at)
      : table().insert({...values,user_id:id});
    const saved = await write.select('updated_at').maybeSingle();
    if (saved.error && saved.error.code !== '23505') throw saved.error;
    if (saved.data) return desired;
  }
  throw Error('Sincronização pendente');
}
