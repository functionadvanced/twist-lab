import {CORNERS} from './cube.js';
const paths={
 cube:'M12 2 21 7v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9a3 3 0 1 1 5 2.2c-1.7 1.1-2 1.4-2 3M12 17h.01',
 shuffle:'M3 6h3c4 0 7 12 11 12h4m-3-3 3 3-3 3M3 18h3c1.6 0 3-1.8 4.4-4M13 9c1.4-1.8 2.4-3 4-3h4m-3-3 3 3-3 3',
 reset:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
 undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M9 12h6m-3-3v6',
 orbit:'M3 15c2.8 3 8.2 3.7 13.5 1.3S23.1 10 20 8m-3-1h4v4M6 16a6.5 6.5 0 1 1 12-3',
 close:'m6 6 12 12M18 6 6 18',play:'m8 4 12 8-12 8z',pause:'M8 4v16M16 4v16',
 prev:'M17 5 8 12l9 7M5 5v14',next:'m7 5 9 7-9 7m12-14v14',copy:'M8 8h12v13H8zM16 8V3H3v13h5',
 check:'m4 12 5 5L20 6',edit:'m3 16 12-12 5 5L8 21l-6 1ZM12 7l5 5',
};
export function icon(name){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[name]||'')+'"/></svg>';}
export function injectIcons(node=document){node.querySelectorAll('i[data-ico]').forEach(i=>{i.innerHTML=icon(i.dataset.ico);});}
export function faceDiagram(slot,lang='zh') {
  const v=CORNERS[slot], [x,y,z]=v;
  const right=[z/Math.SQRT2,0,-x/Math.SQRT2], up=[-x*y/Math.sqrt(6),2/Math.sqrt(6),-z*y/Math.sqrt(6)];
  const dot=(a,b)=>a.reduce((s,t,i)=>s+t*b[i],0);
  const point=p=>[34+14*dot(p,right),33-14*dot(p,up)];
  const label=lang==='en'?[x>0?'R':'L',y>0?'U':'D',z>0?'F':'B']:[x>0?'右':'左',y>0?'上':'下',z>0?'前':'后'];
  const faces=v.map((sign,dim)=>{
    const mid=[0,0,0];mid[dim]=sign;
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const pos=[...mid];pos[(dim+1)%3]=a;pos[(dim+2)%3]=b;return point(pos).join(',');
    });
    const [cx,cy]=point(mid);
    return '<polygon points="'+corners.join(' ')+'" fill="'+['#dfebcf','#edf4e2','#c5d8bb'][dim]+'" stroke="#92a18b"/><text x="'+cx+'" y="'+(cy+3)+'" text-anchor="middle" fill="#344b37" font-size="8">'+label[dim]+'</text>';
  });
  return '<svg viewBox="8 7 52 52" role="img" aria-label="'+(lang==='en'?'The three visible faces':'从外侧看到的三个面')+'">'+faces.join('')+'</svg>';
}
