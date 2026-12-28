export function signatureCanvas(canvas){
 const c=canvas.getContext('2d');
 let W,H,scale,t=0;
 const idx=3;
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>1-Math.pow(1-clamp(x),3),smooth=x=>clamp(x)**2*(3-2*clamp(x)),pi=Math.PI;
let seed=4826;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const sparks=Array.from({length:185},()=>[rand()*pi*2,rand(),rand(),rand()]);
function resize(){
 const ratio=Math.min(2,window.devicePixelRatio||1,1920/canvas.clientWidth);
 W=canvas.width=Math.round(canvas.clientWidth*ratio);H=canvas.height=Math.round(canvas.clientHeight*ratio);
 scale=Math.min(W/1030,H/490);draw();
}
function glow(x,y,w,h,rgb,a){
 if(a<=0)return;
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function box(){
 c.beginPath();c.moveTo(-34,-61);c.lineTo(34,-61);
 c.arcTo(61,-61,61,-34,27);c.arcTo(61,61,34,61,27);
 c.arcTo(-61,61,-61,34,27);c.arcTo(-61,-61,-34,-61,27);c.closePath()
}
function draw(){
 const electric=idx===1||idx===3,deep=idx>=2,lux=idx===0,hit=1.19,age=t-hit;
 const shift=smooth((t-1.20)/.61),x=-301*shift,p=ease((t-.05)/1.12),burst=age<0?0:Math.exp(-age*5);
 const zoom=deep?1+.64*(1-ease(t/1.3))+.08*burst:1+.06*burst;
 c.setTransform(1,0,0,1,0,0);c.fillStyle='#040309';c.fillRect(0,0,W,H);
 c.translate(W/2,H/2);c.scale(scale*zoom,scale*zoom);
 c.globalAlpha=smooth(t/.22);
 glow(x*.3,0,610,325,'93,43,175',.24+.22*burst);
 if(deep){
  for(let j=0;j<12;j++){
   c.save();c.rotate(-.42+.13*Math.sin(t+j));glow(55*(j-6),-250,45,440,'154,104,255',.058*(1-shift*.6));c.restore()
  }
 }
 if(electric||deep){
  c.save();c.globalCompositeOperation='lighter';
  for(const [a,r,k,u] of sparks){
   const q=clamp(age/1.85),force=electric?ease(q):q;
   const len=age<0?75+360*r*(1-p):75+force*(95+r*460);
   const theta=a+Math.min(t,hit)*(.6+k)*.85;
   const X=Math.cos(theta)*len*1.45,Y=Math.sin(theta)*len;
   const intensity=(age<0?.22+.25*p:(1-q)*(.6+burst))*(electric?1:.4);
   c.strokeStyle='rgba(184,131,255,'+clamp(intensity*(.3+u))+')';c.lineWidth=.55+k*1.6;
   c.beginPath();c.moveTo(X,Y);c.lineTo(X*(1+.12*burst)+1,Y*(1+.12*burst)+1);c.stroke()
  }
  c.restore()
 }
 if(electric&&age<.95){
  c.save();c.globalAlpha=clamp(.9-age)*p;
  for(let j=0;j<3;j++){
   c.beginPath();const r=97+j*8+ease(age/.95)*400;c.strokeStyle=['#dbabff','#9161ff','#674cfa'][j];c.lineWidth=j===0?1.6:.65;
   for(let k=0;k<=140;k++){let a=k*pi/70+t*2+j*2,rr=r+Math.sin(31*a+t*36)*2.5+Math.cos(54*a-t*40)*1.6;
    c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr*(idx===3?.5:1)+Math.cos(a)*rr*.18)}
   c.stroke()
  }
  c.restore()
 }
 c.save();c.translate(x,0);
 const size=1+(1-shift)*(deep?.43:.21);c.scale(size,size);
 const tilt=deep?-.96*(1-smooth(t/1.5))+.23*Math.sin(pi*shift):0;
 c.transform(Math.cos(tilt),Math.sin(tilt)*.13,0,1,0,0);
 const tile=smooth((t-.75)/.45);
 glow(0,0,154,154,'125,54,255',.34*tile+burst*.58);
 if(deep)for(let z=16;z>0;z--){
  c.save();c.translate(z*tilt,z*.45);box();c.fillStyle='rgba('+(79-z*2)+',25,'+(173-z*5)+','+tile+')';c.fill();c.restore()
 }
 c.save();box();c.globalAlpha=tile;
 const grad=c.createLinearGradient(-58,-65,55,67);
 grad.addColorStop(0,lux?'#e2ccff':'#d5bfff');grad.addColorStop(.35,'#a66afd');grad.addColorStop(.74,'#743be0');grad.addColorStop(1,'#4620a8');
 c.fillStyle=grad;c.fill();c.strokeStyle='#decaff';c.lineWidth=1;c.stroke();c.clip();
 const sx=(t-1.24)*320-100;glow(sx,-32,44,165,'255,255,255',.54);c.restore();
 const pts=[[-29,33],[-29,-33],[29,33],[29,-33]],lens=[66,87.86,66];let left=p*219.86,tip=pts[0];
 c.beginPath();c.moveTo(...tip);
 for(let j=0;j<3;j++){
  const f=clamp(left/lens[j]);tip=pts[j].map((v,k)=>v+(pts[j+1][k]-v)*f);c.lineTo(...tip);
  left-=lens[j];if(left<=0)break
 }
 c.lineWidth=3+12*smooth((t-.63)/.55);c.lineJoin='round';c.lineCap='square';c.shadowColor='#be80ff';c.shadowBlur=(1-shift)*15*scale;c.strokeStyle='#fff';c.stroke();c.shadowBlur=0;
 glow(...tip,65,3,'227,191,255',1-tile);glow(...tip,18,18,'255,255,255',1-tile);
 c.restore();
 glow(0,0,740,7,'208,178,255',burst*.91);glow(0,0,510,170,'164,95,255',burst*.47);
 const word='NEROCINE',xs=[-207,-132,-65,10,91,165,197,275];
 for(let j=0;j<word.length;j++){
  const f=ease((t-1.68-.073*j)/.58);
  if(!f)continue;
  c.save();c.translate(xs[j]+(1-f)*42,(1-f)*(lux?14:32));c.globalAlpha=f;
  c.font=(j<4?'bold ':'')+'94px Arial';c.textBaseline='middle';c.textAlign='left';
  const l=c.createLinearGradient(0,-38,0,41);
  l.addColorStop(0,j<4?'#fff':'#e1cdff');l.addColorStop(.55,j<4?'#eeeaf8':'#bc91ff');l.addColorStop(1,j<4?'#c7bfd9':'#9765e6');
  if(deep){c.fillStyle='#3e255d';c.fillText(word[j],0,7)}
  c.fillStyle=l;c.fillText(word[j],0,4);
  c.globalAlpha=f*clamp(1-Math.abs((t-2.12)*1050-xs[j]-245)/130);c.fillStyle='white';c.shadowColor='#c9abff';c.shadowBlur=17*scale;c.fillText(word[j],0,4);c.restore()
 }
 if(t>2.06&&t<2.85){const z=(t-2.06)/.79;glow(-238+z*635,-32,72,4,'255,236,255',.8*Math.sin(z*pi))}
}

 resize();
 return {resize,render(seconds){t=seconds;draw()}};
}
