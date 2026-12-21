export function directFormat(src) {
  try {
    const url = new URL(src);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (/\.m3u8$/i.test(url.pathname)) return 'hls';
    if (/\.(mp4|webm|m4v)$/i.test(url.pathname)) return 'video';
  } catch {}
  return '';
}

export function openFilm(item) {
  if (!item || item.media_type === 'tv' || item.first_air_date) return '';
  return ['10378','aqz-KE-bpKQ'].includes(String(item.id)) || item.imdb_id === 'tt1254207'
    ? 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' : '';
}

export function streamOptions(levels) {
  return levels.map(({height,bitrate},index)=>({
    index, height, bitrate,
    label:[height && height+'p', bitrate && (bitrate/1e6).toFixed(2).replace('.',',')+' Mbps'].filter(Boolean).join(' · ') || 'Faixa '+(index+1)
  })).sort((a,b)=>(b.height||0)-(a.height||0) || (b.bitrate||0)-(a.bitrate||0));
}
