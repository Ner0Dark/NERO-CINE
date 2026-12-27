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
