import { useEffect, useRef, useState } from 'react';
import { empty, libraryKey, validate, merge, syncLibrary, equal } from './library';

function read(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(key));
    return { base: validate(cached?.base), value: validate(cached?.value) };
  } catch {
    return { base: empty(), value: empty(), invalid: true };
  }
}

// O componente pai é remontado na troca de conta.
export function useLibrary(client, id, notify) {
  const key = libraryKey(id);
  const [state, render] = useState(() => read(key));
  const current = useRef(state);
  const schedule = useRef(null);
  const mounted = useRef(true);
  const warned = useRef(false);
  function store(next) {
    current.current = next;
    render(next);
    try {
      if (next.invalid) throw Error();
      localStorage.setItem(key,JSON.stringify(next));
    } catch {
      if (!warned.current) notify('Armazenamento local indisponível. Verifique o espaço no aparelho.');
      warned.current = true;
    }
  }
  const change = field => action => {
    if (!mounted.current) return;
    const previous = current.current;
    const value = typeof action === 'function' ? action(previous.value[field]) : action;
    store({...previous,value:{...previous.value,[field]:value}});
    schedule.current?.(600);
  };
  useEffect(() => {
    mounted.current = true;
    if (!client || !id) return () => { mounted.current = false; };
    let disposed = false, running = false, timer, offline = false;
    const plan = delay => {
      clearTimeout(timer);
      if (!disposed) timer = setTimeout(refresh, delay);
    };
    async function refresh() {
      if (running || disposed) return;
      running = true;
      const sent = current.current;
      try {
        const base = await syncLibrary(client,id,sent,()=>!disposed);
        if (disposed) return;
        const value = merge(sent.value,current.current.value,base);
        if (!equal(value,current.current.value) || !equal(base,current.current.base))
          store({...current.current,base,value});
        if (offline) notify('Biblioteca sincronizada.');
        offline = false;
        plan(equal(value,base) ? 120000 : 500);
      } catch {
        if (!disposed && !offline) notify('Sincronização pendente. Tentaremos novamente.');
        offline = true;
        plan(30000);
      } finally { running = false; }
    }
    const resume = () => plan(100);
    schedule.current = plan;
    window.addEventListener('online',resume);
    window.addEventListener('focus',resume);
    refresh();
    return () => {
      disposed = true;
      mounted.current = false;
      clearTimeout(timer);
      window.removeEventListener('online',resume);
      window.removeEventListener('focus',resume);
    };
  },[client,id]);
  return {favorites:state.value.favorites, watchHistory:state.value.watch_history,
    collections:state.value.collections, setFavorites:change('favorites'),
    setWatchHistory:change('watch_history'),setCollections:change('collections')};
}
