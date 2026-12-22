// EmbedMovies returns a blog in legacy webOS frames without Sec-Fetch-Dest.
export function needsPhone(ua, palm = false) {
  const chrome = /Chrome\/(\d+)/i.exec(ua);
  return Boolean((palm || /web[o0]s/i.test(ua)) && (!chrome || Number(chrome[1]) < 80));
}

export function titleLink(item, season, episode) {
  if (!/^[1-9]\d{0,9}$/.test(String(item.id)) || item.art) return '';
  const series = item.media_type === 'tv' || item.first_air_date;
  const path = series ? 'tv/'+item.id+'/'+season+'/'+episode : 'movie/'+item.id;
  return 'https://nero-cine.onrender.com/?titulo='+path;
}

export function readTitle(search) {
  const path = new URLSearchParams(search).get('titulo') || '';
  const match = /^(movie|tv)\/([1-9]\d{0,9})(?:\/(\d{1,4})\/([1-9]\d{0,5}))?$/.exec(path);
  if (!match || (match[1] === 'tv') !== !!match[3]) return null;
  return {type:match[1], id:Number(match[2]), season:Number(match[3]||1), episode:Number(match[4]||1)};
}
