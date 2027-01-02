// Zasady gry dla 2 i 3 graczy.
// Dwóch: każdy ma swoją planszę 10 x 10, sam ustawia flotę i strzela do planszy rywala (duel).
// Trzech: jedna wspólna plansza 11 x 21, wszystkie floty losuje gra i żadne dwa statki się nie stykają (dealFleets, replay).
// Dwóch może też zagrać na takiej samej wspólnej planszy; wybiera gospodarz przed rozpoczęciem.
const SIZES=[4,3,3,2,2,2,1,1,1,1];
// Szerokość planszy, na której toczy się partia: 10 na osobnych planszach, 11 na wspólnej (11 x 21). Numer pola to y * szerokość + x.
let BW=10;const wide=rows=>rows>10?11:10;
const rnd=n=>Math.floor(Math.random()*n);
const cells=s=>Array.from({length:s.n},(_,k)=>s.v?[s.x,s.y+k]:[s.x+k,s.y]);
const idx=s=>cells(s).map(([x,y])=>y*BW+x);
const inside=(s,rows)=>cells(s).every(([x,y])=>x>=0&&y>=0&&x<wide(rows)&&y<rows);
const touch=(a,b)=>cells(a).some(([x,y])=>cells(b).some(([p,q])=>Math.abs(x-p)<2&&Math.abs(y-q)<2));
const fits=(s,others,rows)=>inside(s,rows)&&!others.some(o=>touch(s,o));
function randomFleet(rows){
  for(;;){const f=[];
    for(const n of SIZES){let s,t=0;do s={n,x:rnd(wide(rows)),y:rnd(rows),v:rnd(2)};while(!fits(s,f,rows)&&++t<300);if(t>=300)break;f.push(s)}
    if(f.length===SIZES.length)return f}
}
// dwie albo trzy floty na jednym akwenie, żadne dwa statki się nie stykają
function dealFleets(rows=21,n=3){
  for(;;){const all=[],out=Array.from({length:n},()=>[]);let ok=true;
    for(const z of SIZES){for(const p of out.keys()){let s,t=0;do s={n:z,x:rnd(wide(rows)),y:rnd(rows),v:rnd(2)};while(!fits(s,all,rows)&&++t<400);if(t>=400){ok=false;break}all.push(s);out[p].push(s)}if(!ok)break}
    if(ok)return out}
}
const goodFleet=(f,rows)=>Array.isArray(f)&&f.length===10&&f.every((s,i)=>s&&s.n===SIZES[i]&&Number.isInteger(s.x)&&Number.isInteger(s.y)&&inside(s,rows))&&f.every((s,i)=>fits(s,f.slice(0,i),rows));
const goodShots=(a,rows)=>(Array.isArray(a)?a:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<rows*wide(rows));
// Cały stan wynika z list strzałów. Trafienie daje kolejny strzał.
// quits[p]: po ilu strzałach partii gracz p się poddał. winner: -1 gra trwa.
// max: ile statków można zatopić w jednej kolejce (0: bez ograniczeń); po ostatnim dozwolonym kolej przechodzi dalej.
// Gdy ostatnie floty toną od jednego strzału, wygrywa ten, kto strzelił.
// Gra z limitem czasu (timed): zamiast listy strzałów każdy gracz ma ruchy {s,i}: i to pole albo -1 (stracona kolejka), a s to stempel
// chwili partii, w której ruch powstał: 1000 x liczba straconych kolejek + liczba dotychczasowych ruchów. skips: s*10+gracz, czyli kolejki,
// które stracił gracz bez połączenia; zapisują je pozostali. Taki zapis ma pierwszeństwo, a ruch ze starszym stemplem przepada, dlatego
// spóźniony strzał nie zmieni partii i każdy telefon liczy ją tak samo. Druga stracona kolejka z rzędu: gracz odpada.
const move=(s,i)=>s*1000+i+1,moves=(a,rows)=>(Array.isArray(a)?a:[]).filter(m=>Number.isInteger(m)&&m>=0).map(m=>({s:Math.floor(m/1000),i:m%1000-1})).filter(m=>m.i<rows*wide(rows));
function feed(shots,skips){
  const at=shots.map(()=>0),q={passes:0,streak:shots.map(()=>0),dropped:shots.map(()=>false),stamp:n=>q.passes*1000+n,
    next(p,n){const l=shots[p];if(!skips)return l[at[p]++];
      const s=q.stamp(n);if(skips.has(s*10+p))return -1;
      for(;at[p]<l.length;at[p]++){if(l[at[p]].s>s)return;if(l[at[p]].s===s)return l[at[p]++].i}},
    pass(p){q.passes++;return ++q.streak[p]>1&&(q.dropped[p]=true)}};
  return q
}
function replay(fleets,shots,first,quits=[],lim=1e9,max=0,skips=null){
  const N=fleets.length,map={},marks={},hits=fleets.map(()=>SIZES.map(()=>0)),alive=fleets.map(()=>true),gone=fleets.map(()=>false),f=feed(shots,skips);
  fleets.forEach((f,p)=>f.forEach((s,k)=>idx(s).forEach(i=>(map[i]||=[]).push([p,k]))));
  let turn=first,winner=-1,last=null,n=0,down=0;
  const step=()=>{down=0;do turn=(turn+1)%N;while(!alive[turn])};
  const settle=by=>{const a=alive.flatMap((v,p)=>v?[p]:[]);if(a.length<2)winner=a.length?a[0]:by;else if(!alive[turn])step()};
  const quit=()=>{let any=false;for(let p=0;p<N;p++)if(alive[p]&&Number.isInteger(quits[p])&&n>=quits[p]){alive[p]=false;gone[p]=any=true}if(any)settle(turn)};
  quit();
  while(winner===-1&&n<lim){
    const p=turn,i=f.next(p,n);if(i===undefined)break;
    if(i<0){n++;last={p,i:-1,c:0,hit:false,on:[],sunk:[],out:[],pass:true};if(f.pass(p)){alive[p]=false;gone[p]=true;settle(p)}else step();quit();continue}
    if(marks[i])continue;n++;f.streak[p]=0;
    const on=(map[i]||[]).filter(([q])=>!gone[q]),sunk=[],out=[];
    for(const[q,k]of on)if(++hits[q][k]===SIZES[k])sunk.push([q,k]);
    for(const[q]of sunk)if(alive[q]&&hits[q].every((h,j)=>h===SIZES[j])){alive[q]=false;out.push(q)}
    marks[i]={c:on.length,p};last={p,i,c:on.length,hit:on.length>0,on,sunk,out};
    down+=sunk.length;const full=max>0&&down>=max;if(out.length)settle(p);
    if(winner===-1&&turn===p&&(!on.length||full)){last.full=full;step()}quit()
  }
  return{marks,hits,alive,gone,turn,winner,last,n,stamp:f.stamp(n),streak:f.streak,dropped:f.dropped}
}
// Dwóch graczy. Wynik ma ten sam kształt co replay, tylko strzały są osobno: res[p] to strzały gracza p w planszę rywala.
function duel(fleets,shots,first,quits=[],lim=1e9,max=0,skips=null){
  const maps=fleets.map(f=>{const m={};f.forEach((s,k)=>idx(s).forEach(i=>m[i]=k));return m});
  const res=[{},{}],hits=fleets.map(()=>SIZES.map(()=>0)),alive=[true,true],gone=[false,false],f=feed(shots,skips);let turn=first,winner=-1,last=null,n=0;
  const quit=()=>{for(const p of[0,1])if(winner<0&&Number.isInteger(quits[p])&&n>=quits[p]){alive[p]=false;gone[p]=true;winner=1-p}};
  quit();
  while(winner<0&&n<lim){
    const p=turn,q=1-p,i=f.next(p,n);if(i===undefined)break;
    if(i<0){n++;last={p,i:-1,c:0,hit:false,on:[],sunk:[],out:[],pass:true};if(f.pass(p)){alive[p]=false;gone[p]=true;winner=q}else turn=q;quit();continue}
    if(res[p][i])continue;n++;f.streak[p]=0;
    const k=maps[q][i],hit=k!==undefined,sunk=[],out=[];res[p][i]={c:+hit,p};
    if(hit&&++hits[q][k]===SIZES[k]){sunk.push([q,k]);if(hits[q].every((h,j)=>h===SIZES[j])){alive[q]=false;out.push(q);winner=p}}
    last={p,i,c:+hit,hit,on:hit?[[q,k]]:[],sunk,out};if(!hit)turn=q;quit()
  }
  return{res,hits,alive,gone,turn,winner,last,n,stamp:f.stamp(n),streak:f.streak,dropped:f.dropped}
}
const isSunk=(b,p,k)=>b.hits[p][k]===SIZES[k];
// Komputer zna tylko to, co widzą wszyscy: trafienia i kształty zatopionych, oraz własną flotę (w grze na dwóch pustą, bo stoi na innej planszy).
// Statki się nie stykają, więc pola wokół własnych i zatopionych oraz na skos od trafień są puste.
function botAim(b,marks,fleets,p,rows){
  const size=rows*BW,shut=new Set(),known=new Set(),near=(i,d)=>{const x=i%BW+(d===1)-(d===-1),j=i+d;return x>=0&&x<BW&&j>=0&&j<size?j:-1};
  const DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]],ALL=[...DIAG,[0,0],[1,0],[-1,0],[0,1],[0,-1]],halo=(i,ds)=>{const x=i%BW,y=Math.floor(i/BW);for(const[a,c]of ds){const X=x+a,Y=y+c;if(X>=0&&X<BW&&Y>=0&&Y<rows)shut.add(Y*BW+X)}};
  fleets.forEach((f,q)=>f.forEach((s,k)=>{const sunk=isSunk(b,q,k);if(sunk||q===p||b.gone[q])idx(s).forEach(i=>known.add(i));if(sunk||q===p)idx(s).forEach(i=>halo(i,ALL))}));
  const open=i=>marks[i]?.c>0&&!known.has(i),can=i=>!marks[i]&&!shut.has(i),line=[],lone=[];
  for(let i=0;i<size;i++)if(open(i))halo(i,DIAG);
  for(let i=0;i<size;i++)if(open(i)){const has=[1,-1,BW,-BW].filter(d=>{const j=near(i,d);return j>=0&&open(j)});
    for(const d of[1,-1,BW,-BW]){const j=near(i,d);if(j>=0&&can(j))(has.includes(-d)?line:lone).push(j)}}
  for(const a of[line,lone])if(a.length)return a[rnd(a.length)];
  const big=Math.max(1,...SIZES.filter((n,k)=>fleets.some((_,q)=>q!==p&&!b.gone[q]&&!isSunk(b,q,k)))),w=Array(size).fill(0);
  for(let v=0;v<2;v++)for(let y=0;y<rows;y++)for(let x=0;x<BW;x++){const s={n:big,x,y,v};if(!inside(s,rows))continue;const c=idx(s);if(c.every(can))c.forEach(i=>w[i]++)}
  const pool=w.flatMap((_,i)=>can(i)?[i]:[]),top=Math.max(...pool.map(i=>w[i])),best=pool.filter(i=>w[i]>=top*.7);
  if(best.length)return best[rnd(best.length)];
  const any=w.flatMap((_,i)=>marks[i]?[]:[i]);return any[rnd(any.length)]
}
