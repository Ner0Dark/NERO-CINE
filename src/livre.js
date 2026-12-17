import { art } from './demo';
export const LIVRE = [
  ['aqz-KE-bpKQ','Big Buck Bunny',2008,'3.0',100,'Um coelho gigante dá o troco em três roedores.'],
  ['eRsGyueVLvQ','Sintel',2010,'3.0',15,'Uma jovem cruza o mundo atrás de um filhote de dragão.'],
  ['R6MlUcmOul8','Tears of Steel',2012,'3.0',210,'Ficção científica com robôs em Amsterdã.'],
  ['WhWc3b3KhnY','Spring',2019,'4.0',140,'Uma pastora e seu cão despertam a primavera.']
].map(([yt,title,year,v,h,overview]) => ({ id: yt, yt, title, overview, media_type: 'movie', release_date: String(year), license: `© Blender Foundation, CC BY ${v}`, art: art(title,h), wide: art(title,h,true) }));
