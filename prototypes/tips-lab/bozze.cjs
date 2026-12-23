const {chromium}=require('playwright');
const css=`
.tip{position:fixed;z-index:9;color:var(--l-bg);background:var(--l-ink);font-family:var(--l-font);font-weight:650;text-align:left;line-height:1.22;text-wrap:balance;box-shadow:0 6px 22px #0006}
.A{padding:11px 13px;border-radius:18px;font-size:16.5px}
.A i{position:absolute;width:20px;height:20px;background:inherit;transform:rotate(45deg);border-radius:3px}
.B{color:var(--l-on);background:var(--l-act);left:92px;right:92px;bottom:16px;height:66px;margin:0 8px;box-sizing:border-box;display:grid;place-items:center;text-align:center;padding:4px 14px;border-radius:33px;font-size:15px}
.C{box-shadow:none;left:10px;right:10px;top:8px;min-height:60px;box-sizing:border-box;display:grid;grid-template-columns:58px 1fr;gap:12px;align-items:center;padding:3px 16px 3px 10px;border-radius:18px;font-size:17.5px}
@supports(color:red){.l-empty .tip{z-index:99}}.C svg{width:58px;height:54px;display:block}`;
const S='fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
// omino che indica; omino sul divano
const point=`<svg viewBox="0 0 58 54" ${S} stroke-width="6"><circle cx="21" cy="10" r="7" fill="currentColor" stroke="none"/><path d="M21 22V36" stroke-width="9"/><path d="M21 38L15 50M21 38L28 50M22 22L36 17L49 9M20 23L12 32"/></svg>`;
const sofa=`<svg viewBox="0 0 58 54" ${S}><rect x="9" y="12" width="40" height="26" rx="6" fill="#d98a6c" stroke="none"/><rect x="3" y="33" width="52" height="13" rx="5" fill="#b4502b" stroke="none"/><path d="M8 46V50M50 46V50" stroke="#b4502b" stroke-width="4"/><path d="M4 24V38M54 24V38" stroke="#b4502b" stroke-width="7"/><circle cx="15" cy="22" r="6.5" fill="currentColor" stroke="none"/><path d="M22 29H33" stroke-width="8"/><path d="M34 29L41 20L47 30M24 29L29 39" stroke-width="5"/></svg>`;
const T={u:'Serie finita prima? Tocca lo schermo e vai avanti.',f:'Il divano ti aspetta. Lascialo aspettare.'};
const Bt={u:'Serie finita prima? Tocca lo schermo.',f:'Il divano può aspettare.'};
const W=+process.argv[2]||360,H=+process.argv[3]||640,scheme=process.argv[4]||'dark',tag=process.argv[5]||'';
(async()=>{const b=await chromium.launch();
await Promise.all(['A','B','C'].flatMap(o=>['u','f'].map(async k=>{
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2,colorScheme:scheme});
await p.goto('http://localhost:4198/?fixture=countdown&exercise='+(k=='u'?'squat':'plank'));await p.waitForTimeout(2500);await p.addStyleTag({content:css});
const r=await p.evaluate(({o,k,t,ic})=>{
document.querySelectorAll('.run-count').forEach(e=>e.textContent='8');
document.querySelectorAll('.run-meta span:last-child').forEach(e=>e.textContent='00:02');
document.querySelectorAll('.run-sub').forEach(e=>{if(k=='f')e.textContent='Dopo: Plank, 30 secondi'});
const host=document.querySelector('.l-empty')||document.querySelector('main');
const d=document.createElement('div');d.className='tip '+o;d.innerHTML=(o=='C'?ic:'')+'<span>'+t+'</span>'+(o=='A'?'<i></i>':'');
(o=='B'?document.querySelector('.l-full'):host).append(d);
if(o=='A'){const c=[...document.querySelectorAll('.l-empty .run-figure circle')].map(e=>e.getBoundingClientRect()).sort((a,b)=>b.width-a.width)[0];const h={x:c.x+c.width/2,y:c.y+c.height/2,r:c.width/2};const i=d.querySelector('i');
if(k=='u'){d.style.left=h.x+h.r+14+'px';d.style.right='10px';d.style.top=h.y-24+'px';i.style.cssText='left:-7px;top:14px'}
else{d.style.right='12px';d.style.width='200px';d.style.bottom=innerHeight-(h.y-h.r-14)+'px';i.style.cssText='bottom:-6px;right:'+(innerWidth-12-h.x-10)+'px'}}
const q=d.getBoundingClientRect(),n=document.querySelector('.run-count').getBoundingClientRect(),s=document.querySelector('.run-sub').getBoundingClientRect();return [o,k,q.top,q.bottom,q.left,q.right,'num',n.top,'sub',s.bottom].join(' ')},
{o,k,t:(o=='B'?Bt:T)[k],ic:k=='u'?point:sofa});console.log(r);
await p.screenshot({path:`${__dirname}/${tag}${o}-${k}.png`});})));await b.close()})()
