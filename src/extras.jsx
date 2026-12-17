import React, { useEffect, useState } from 'react';
import { LIVRE } from './livre';
import { MEUS } from './meus-videos';
import { art } from './demo';

const API = 'https://api.themoviedb.org/3';
const meus = MEUS.map((m, i) => ({ ...m, media_type: 'movie', license: 'Vídeo próprio', art: art(m.title, 200 + i * 40), wide: art(m.title, 200 + i * 40, true) }));

export function useCatalogo(key) {
  const [livres, setLivres] = useState(LIVRE);
  useEffect(() => {
    if (!key) return;
    Promise.all(LIVRE.map(async m => {
      try {
        const d = await (await fetch(`${API}/search/movie?api_key=${key}&query=${encodeURIComponent(m.title)}&primary_release_year=${m.release_date}`)).json();
        const hit = d.results?.find(x => x.original_title === m.title && (m.title !== 'Spring' || /shepherd/i.test(x.overview)));
        return hit?.poster_path ? { ...m, poster_path: hit.poster_path, backdrop_path: hit.backdrop_path } : m;
      } catch { return m; }
    })).then(setLivres);
  }, [key]);
  return [...meus, ...livres];
}

const TIPOS = { flatrate: 'Assinatura', free: 'Grátis', ads: 'Com anúncios', rent: 'Aluguel', buy: 'Compra' };
export function OndeAssistir({ item, apiKey }) {
  const [br, setBr] = useState(null);
  const type = item.media_type || (item.title ? 'movie' : 'tv');
  useEffect(() => {
    let on = true;
    setBr(null);
    fetch(`${API}/${type}/${item.id}/watch/providers?api_key=${apiKey}`)
      .then(r => r.json()).then(d => on && setBr(d.results?.BR || {})).catch(() => on && setBr({ erro: true }));
    return () => { on = false; };
  }, [item.id, type, apiKey]);
  const tipos = Object.keys(TIPOS).filter(k => br?.[k]);
  return <div className="onde">
    <h3>Onde assistir no Brasil</h3>
    {!br ? <p>Procurando…</p> : br.erro ? <p>Não foi possível consultar agora.</p> : !tipos.length ? <p>Nenhum serviço informado para o Brasil.</p> :
      tipos.map(k => <div className="onde-linha" key={k}><b>{TIPOS[k]}</b>{br[k].map(p =>
        <a key={p.provider_id} href={br.link} target="_blank" rel="noreferrer"><img decoding="async" src={`https://image.tmdb.org/t/p/w92${p.logo_path}`} alt="" />{p.provider_name}</a>)}</div>)}
    <small>Dados de disponibilidade: JustWatch</small>
  </div>;
}
