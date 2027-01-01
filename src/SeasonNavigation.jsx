import React,{useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import './season-navigation.css';

export default function SeasonNavigation({strip,seasons,current,tv}){
  const [edges,setEdges]=useState(0);
  useEffect(()=>{
    const row=strip.current;
    if(tv||!row){setEdges(0);return;}
    const desktop=matchMedia('(any-pointer:fine), (min-width:1000px)');
    function update(){
      const max=row.scrollWidth-row.clientWidth;
      setEdges(desktop.matches && max>1 ?
        (row.scrollLeft>1?1:0) | (row.scrollLeft<max-1?2:0) : 0);
    }
    function reveal(){
      if(desktop.matches){
        const card=row.querySelector('.active');
        if(card){
          const left=card.getBoundingClientRect().left-row.getBoundingClientRect().left;
          if(left<0 || left+card.offsetWidth>row.clientWidth)
            row.scrollLeft+=left-(row.clientWidth-card.offsetWidth)/2;
        }
      }
      update();
    }
    reveal();
    const observer=window.ResizeObserver && new ResizeObserver(reveal);
    observer?.observe(row);
    row.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',reveal);
    return ()=>{
      observer?.disconnect();
      row.removeEventListener('scroll',update);
      window.removeEventListener('resize',reveal);
    };
  },[strip,seasons,current,tv]);
  function move(direction){
    const row=strip.current;
    if(!row||row.children.length<2)return;
    const step=row.children[1].offsetLeft-row.children[0].offsetLeft;
    const count=Math.max(1,Math.floor(row.clientWidth/step));
    row.scrollBy({left:direction*count*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  const total=seasons.length;
  const label=<span className="series-count">{total?total+(total===1?' temporada':' temporadas'):'Catálogo TMDB'}</span>;
  if(!edges)return label;
  return <div className="season-nav">{label}
    <button type="button" aria-controls="series-seasons" aria-label="Temporadas anteriores" disabled={!(edges&1)} onClick={()=>move(-1)}><ChevronLeft size={20}/></button>
    <button type="button" aria-controls="series-seasons" aria-label="Próximas temporadas" disabled={!(edges&2)} onClick={()=>move(1)}><ChevronRight size={20}/></button>
  </div>;
}
