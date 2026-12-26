import {DAYS} from '../src/data.js'
const AL={high:'snow',hyeop:'beach',handam:'cafe'};const A=x=>AL[x]||x
let krw=0,tk=0,b=0,n=0;for(const D of DAYS){let p=null;for(const l of D.legs){n++;if(l.t1<=l.t0)console.log('BAD dur',D.d,l.t);if(p&&l.t0<p.t1)console.log('OVERLAP',D.d,l.t||l.title,p.t1-l.t0);const s=l.a||l.p,e=p&&(p.b||p.p);if(p&&A(s)!==A(e))console.log('jump',D.d,e,'->',s);
for(const q of l.stops||[])if(q.t<=l.t0||q.t>=l.t1)console.log('stop?',l.t);if(l.cost?.krw){krw+=l.cost.per==='车'?l.cost.krw/3:l.cost.krw;if(l.cost.per=='人')b++}if(l.ticket)tk+=l.ticket;p=l}}
console.log('legs',n,'岛内/人 krw',krw,'cny',krw/200,'buses',b,'tickets',tk)
