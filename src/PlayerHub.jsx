import React from 'react';
import {Flame, Captions, Layers, Sparkles, Check, CalendarDays} from 'lucide-react';

const cards={
  fenixflix:['fenixflix','Melhor player.',Flame],
  bingeapi:['BingeAPI','Legendado com qualidade',Captions],
  embedmovies:['Embed movies','Multiplayers Secundarios.',Layers],
  anime:['Nero Anime','Player de Animes.',Sparkles]
};

export function PlayerHub({sources,active,change,anime}){
  const ids=sources.map(p=>p.id);
  if(anime && ids.includes('fenixflix'))ids.push('anime');
  return <div className="nc-sources" role="group" aria-label="Escolha o player">
    {ids.map(id=>{
      const [name,subtitle,Icon]=cards[id];
      return <button type="button" key={id} className={'nc-source nc-'+id} aria-pressed={active===id}
        aria-label={name+' - '+subtitle} onClick={()=>change(id)}>
        <span className="nc-icon"><Icon size={22}/></span>
        <span className="nc-copy"><b>{name}</b><small>{subtitle}</small></span>
        {active===id && <Check className="nc-check" size={17}/>}
      </button>
    })}
  </div>
}

const statuses={'Returning Series':'Em exibição','In Production':'Em produção',Ended:'Encerrada',Canceled:'Cancelada',Planned:'Planejada',Pilot:'Piloto',Released:'Lançado','Post Production':'Pós-produção','Rumored':'Ainda sem confirmação'};
export const statusLabel=value=>statuses[value]||value;

export function NextAir({info}){
  const next=info?.next_episode_to_air;
  if(!next)return null;
  return <div className="nc-air"><CalendarDays size={20}/>
    <div><small>Próximo episódio · T{next.season_number} E{next.episode_number}</small>
    <b>{next.air_date?next.air_date.split('-').reverse().join('/'):'Data a confirmar'}{next.name?' · '+next.name:''}</b></div>
  </div>
}
