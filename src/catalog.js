const cache = new Map();
export function catalogFetch(url) {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.promise;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeout = setTimeout(() => controller?.abort(), 12000);
  const promise = fetch(url,controller ? {signal:controller.signal} : {}).then(async res => {
    if (!res.ok) throw Object.assign(Error('Catálogo temporariamente indisponível.'), {status:res.status});
    const payload = await res.json();
    return {ok:true, json: async () => payload};
  }).catch(error => { cache.delete(url); throw error; }).finally(()=>clearTimeout(timeout));
  if (cache.size >= 60) cache.delete(cache.keys().next().value);
  cache.set(url,{promise,expires:Date.now()+300000});
  return promise;
}

export const normalize = text => String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const dateOf = item => item.release_date || item.first_air_date || '';
export const genreFor = (type,genre) => type==='tv' ? ({28:10759,12:10759,14:10765,878:10765,10752:10768}[genre] || genre) : genre;
export function sorted(items, sort) {
  const distinct = new Map(items.map(x=>[x.media_type+'-'+x.id,x]));
  return [...distinct.values()].sort((a,b) => {
    if (sort.startsWith('primary_release_date')) {
      const x = dateOf(a), y = dateOf(b);
      if (!x || !y) return Number(!!y)-Number(!!x);
      return x.localeCompare(y)*(sort.endsWith('asc') ? 1 : -1);
    }
    const field = sort.split('.')[0];
    return (b[field]||0)-(a[field]||0);
  });
}

export async function searchPage(api,key,term,filters,page) {
  const types = filters.type==='multi' ? ['movie','tv'] : [filters.type];
  const lists = await Promise.all(types.map(async type=>{
    const genre = genreFor(type,filters.genre);
    const params = new URLSearchParams({api_key:key,language:'pt-BR',page:String(page)});
    if (term) params.set('query',term);
    else {
      params.set('sort_by',type==='tv' ? filters.sort.replace('primary_release_date','first_air_date') : filters.sort);
      if (genre) params.set('with_genres',genre);
      if (filters.rating) params.set('vote_average.gte',filters.rating);
      if (filters.language) params.set('with_original_language',filters.language);
      if (filters.country) params.set('with_origin_country',filters.country);
      if (filters.provider) { params.set('watch_region','BR'); params.set('with_watch_providers',filters.provider); }
    }
    if (filters.year) params.set(type==='tv'?'first_air_date_year':'primary_release_year',filters.year);
    const data = await (await catalogFetch(api+'/'+(term?'search':'discover')+'/'+type+'?'+params)).json();
    const items = (data.results||[]).filter(x=>!term || (
      (!genre || (x.genre_ids||[]).includes(Number(genre))) &&
      (!filters.rating || x.vote_average>=Number(filters.rating)) &&
      (!filters.language || x.original_language===filters.language) &&
      (!filters.year || dateOf(x).startsWith(filters.year))
    )).map(x=>({...x,media_type:type}));
    return {items,more:page<Math.min(data.total_pages||1,500)};
  }));
  return {items:[].concat(...lists.map(x=>x.items)),more:lists.some(x=>x.more)};
}

export function correction(text, candidates) {
  const term = normalize(text);
  if (term.length < 4 || term.length > 70) return '';
  let best = '', score = term.length > 7 ? 3 : 2;
  for (const original of candidates) {
    const target = normalize(original);
    if (Math.abs(target.length-term.length) >= score) continue;
    let row = Array.from({length:term.length+1},(_,i)=>i);
    for (let i=1;i<=target.length;i++) {
      const prev = row;
      row = [i];
      for (let j=1;j<=term.length;j++)
        row[j] = Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(target[i-1]!==term[j-1]));
    }
    const distance = row[term.length];
    if (!distance) return '';
    if (distance < score) { best = original; score = distance; }
  }
  return best;
}
