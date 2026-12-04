import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Fresh implementation, December 4 2026. 0 unknown, 1 black, 2 white.
export function cluesOf(a) {
  const out=[]; let run=0;
  for(const v of a) { if(v===1) run++; else if(run) {out.push(run);run=0;} }
  if(run) out.push(run); return out;
}
export function parse(text) {
  const lines=text.replace(/\r/g,'').trimEnd().split('\n');
  const [w,h]=lines[0].trim().split(/\s+/).map(Number);
  const clues=lines.slice(1,1+h+w).map(s=>s.trim().split(/\s+/).map(Number).filter(x=>x>0));
  if(clues.length!==w+h) throw Error('Missing clues');
  const cells=[];
  for(let r=0;r<h;r++) cells.push(Int32Array.from({length:w},(_,c)=>r*w+c));
  for(let c=0;c<w;c++) cells.push(Int32Array.from({length:h},(_,r)=>r*w+c));
  return {w,h,clues,cells};
}
// Paths in a block-placement DAG. A block edge includes its mandatory separator.
export function lineDP(a, clue, detailed=false) {
  const n=a.length,k=clue.length,s=n+2;
  const bad=new Int16Array(n+1);
  for(let i=0;i<n;i++) bad[i+1]=bad[i]+(a[i]===2);
  const ways=new Float64Array((k+1)*s);
  ways[k*s+n]=1;
  for(let j=k;j>=0;j--) for(let i=n-1;i>=0;i--) {
    const z=j*s+i;
    let v=a[i]===1?0:ways[z+1];
    if(j<k) {
      const e=i+clue[j];
      if(e<=n && bad[e]===bad[i] && (e===n || a[e]!==1))
        v+=ways[(j+1)*s+Math.min(n,e+1)];
    }
    ways[z]=v;
  }
  const total=ways[0], force=new Uint8Array(n),prob=new Float64Array(n);
  if(!total) return {total,force,prob};
  const f=new Float64Array(ways.length),diff=new Float64Array(n+1);
  const support=new Int32Array(n+1),empty=new Uint8Array(n);
  f[0]=1;
  for(let j=0;j<=k;j++) for(let i=0;i<n;i++) {
    const z=j*s+i,v=f[z]; if(!v) continue;
    if(a[i]!==1 && ways[z+1]) {f[z+1]+=v;empty[i]=1;}
    if(j<k) {
      const e=i+clue[j],next=(j+1)*s+Math.min(n,e+1);
      if(e<=n && bad[e]===bad[i] && (e===n||a[e]!==1) && ways[next]) {
        f[next]+=v;
        const mass=v*ways[next]/total;
        diff[i]+=mass;diff[e]-=mass;support[i]++;support[e]--;
        if(e<n) empty[e]=1;
      }
    }
  }
  let p=0,b=0;
  for(let i=0;i<n;i++) {p+=diff[i];b+=support[i];prob[i]=Math.max(0,Math.min(1,p));force[i]=!b?2:!empty[i]?1:0;}
  return detailed?{total,force,prob,ways,s,n,k,a,clue,bad}:{total,force,prob};
}
// Reorder the DAG's two branches by best additive marginal score; unrank lazily.
function arrangementSource(a,clue,phase) {
  const d=lineDP(a,clue,true),{n,k,s,ways,bad,prob}=d;
  const best=new Float64Array(ways.length);best.fill(-Infinity);best[k*s+n]=0;
  const order=new Uint8Array(ways.length),lf=new Float64Array(n+1),le=new Float64Array(n+1);
  for(let i=0;i<n;i++) {lf[i+1]=lf[i]+Math.log(Math.max(1e-10,prob[i]));le[i+1]=le[i]+Math.log(Math.max(1e-10,1-prob[i]));}
  for(let j=k;j>=0;j--) for(let i=n-1;i>=0;i--) {
    const z=j*s+i;
    let gap=a[i]===1?-Infinity:le[i+1]-le[i]+best[z+1],block=-Infinity;
    if(j<k) {
      const e=i+clue[j];
      if(e<=n&&bad[e]===bad[i]&&(e===n||a[e]!==1)) block=lf[e]-lf[i]+(e<n?le[e+1]-le[e]:0)+best[(j+1)*s+Math.min(n,e+1)];
    }
    order[z]=block>gap?1:0;best[z]=Math.max(gap,block);
  }
  function at(rank) {
    const out=new Uint8Array(n);out.fill(2);let i=0,j=0;
    while(i<n) {
      const z=j*s+i,e=j<k?i+clue[j]:n+1,next=(j+1)*s+Math.min(n,e+1);
      const cw=e<=n&&bad[e]===bad[i]&&(e===n||a[e]!==1)?ways[next]:0;
      const ce=a[i]===1?0:ways[z+1];
      let take;
      if(order[z]) {take=rank<cw;if(!take)rank-=cw;}
      else {take=rank>=ce;if(take)rank-=ce;}
      if(take) {out.fill(1,i,e);i=Math.min(n,e+1);j++;} else i++;
    }
    return out;
  }
  let ix=0,phaseDone=!phase;
  return {total:d.total,next() {
    if(!phaseDone) {phaseDone=true;return phase;}
    while(ix<d.total) {
      const out=at(ix++);
      if(phase && out.every((v,i)=>v===phase[i])) continue;
      return out;
    }
    return null;
  }};
}
export function valid(p,g) {
  return p.cells.every((ids,l)=>cluesOf(Array.from(ids,x=>g[x])).join(',')===p.clues[l].join(','));
}
function luby(i) {let k=1;while((1<<k)-1<i)k++;return i===(1<<k)-1?1<<(k-1):luby(i-(1<<(k-1))+1);}
export function solve(p,budget=150000,options={}) {
  const {w,h,clues,cells}=p,N=w*h,L=w+h;
  const cache=Array.from({length:L},()=>new Map());
  const phase=Array(L),weights=new Uint32Array(L),ngBy=new Map(),active=[],activeIDs=new Set();
  const literals=new Map();let nextID=1,work=0,nodes=0,conflicts=0,restarts=0,hits=0,skips=0,maxDepth=0,ngs=0,ngLen=0;
  let stop=false,restartAt=0,answer=null,bestGrid=new Uint8Array(N),most=0;
  const root=new Uint8Array(N),reasonRoot=Array(N).fill(0n);
  function evalLine(g,l) {
    work++;
    const ids=cells[l],a=new Uint8Array(ids.length);let key='';
    for(let i=0;i<ids.length;i++) {const v=g[ids[i]];a[i]=v;key+=v;}
    const cm=cache[l];let d=cm.get(key);
    if(d) hits++;
    else {d=lineDP(a,clues[l]);if(cm.size>=256) cm.delete(cm.keys().next().value);cm.set(key,d);}
    return d;
  }
  function propagate(g,why,seed) {
    const queue=seed.slice(),inQ=new Uint8Array(L),results=Array(L);
    for(const l of seed)inQ[l]=1;
    for(let z=0;z<queue.length;z++) {
      const l=queue[z];inQ[l]=0;
      const d=evalLine(g,l);results[l]=d;
      if(!d.total) return {bad:l};
      const ids=cells[l];let deps=0n;
      if(options.reason==='full') for(const x of ids) if(g[x])deps|=why[x];
      for(let i=0;i<ids.length;i++) if(d.force[i] && !g[ids[i]]) {
        const x=ids[i];g[x]=d.force[i];why[x]=deps;
        const other=l<h?h+x%w:Math.floor(x/w);
        if(!inQ[other]){inQ[other]=1;queue.push(other);}
      }
    }
    for(let l=0;l<L;l++) if(!results[l])results[l]=evalLine(g,l);
    return {results};
  }
  function idFor(line,a) {const key=line+':'+Array.from(a).join('');let id=literals.get(key);if(!id){id=nextID++;literals.set(key,id);}return id;}
  function forbidden(id) {
    const list=ngBy.get(id);if(!list)return false;
    for(const ng of list)if(ng.every(x=>x===id||activeIDs.has(x)))return true;
    return false;
  }
  function learn(g,why,bad) {
    conflicts++;weights[bad]++;
    let cause=[];
    if(options.reason==='full') {
      let deps=0n;for(const x of cells[bad])deps|=why[x];
      cause=active.filter((_,i)=>(deps&(1n<<BigInt(i)))!==0n);
    } else {
      const touched=new Set(cells[bad]);
      cause=active.filter(d=>d.indices.some(x=>touched.has(x)));
    }
    // Keeping a conservative fallback avoids an empty approximate conflict.
    if(!cause.length) cause=active.slice();
    if(cause.length && cause.length<=4) {
      const ids=cause.map(d=>d.id);ngs++;ngLen+=ids.length;
      if(ngs%15000===0)ngBy.clear();
      for(const id of ids) {if(!ngBy.has(id))ngBy.set(id,[]);ngBy.get(id).push(ids);}
    }
    let jump=-1;for(let i=0;i<active.length;i++)if(cause.includes(active[i]))jump=i;
    return jump;
  }
  const init=propagate(root,reasonRoot,Array.from({length:L},(_,i)=>i));
  if(init.bad!==undefined)return {grid:root,solved:false,work,nodes,conflicts};
  function dfs(g,why,results) {
    if(work>=budget){stop=true;return -2;}
    let count=0;for(const x of g)if(x)count++;
    if(count>most){most=count;bestGrid=g.slice();}
    if(count===N){if(valid(p,g))answer=g.slice();return -2;}
    let selected=-1,best=Infinity;
    for(let l=0;l<L;l++) {
      if(!cells[l].some(x=>!g[x]))continue;
      const score=results[l].total;
      if(score<best){best=score;selected=l;}
    }
    if(selected<0)return -2;
    const line=selected,indices=cells[line],a=Uint8Array.from(indices,x=>g[x]);
    let source,seed;
    if(best<=(options.cap??4096)) {
      const saved=phase[line];const ph=saved&&saved.every((v,i)=>!a[i]||a[i]===v)?saved:null;
      source=arrangementSource(a,clues[line],ph);seed=Array.from(new Set(Array.from(indices,x=>line<h?h+x%w:Math.floor(x/w))));
    } else {
      let pos=-1,confidence=-1;
      for(let i=0;i<a.length;i++)if(!a[i]){const c=Math.abs(results[line].prob[i]-.5);if(c>confidence){confidence=c;pos=i;}}
      const preferred=results[line].prob[pos]>=.5?1:2;let ix=0;
      source={next(){if(ix===2)return null;const b=new Uint8Array(a.length);b[pos]=ix++===0?preferred:3-preferred;return b;}};
      seed=[line,line<h?h+indices[pos]%w:Math.floor(indices[pos]/w)];
    }
    const depth=active.length;maxDepth=Math.max(maxDepth,depth);
    let pattern;
    while((pattern=source.next())) {
      if(work>=budget){stop=true;return -2;}
      const id=idFor(line,pattern);
      if(forbidden(id)){skips++;continue;}
      nodes++;
      const next=g.slice(),reasons=why.slice(),bit=1n<<BigInt(depth);
      let compatible=true;
      for(let i=0;i<indices.length;i++)if(pattern[i]) {
        const x=indices[i];if(next[x]&&next[x]!==pattern[i]){compatible=false;break;}
        if(!next[x]){next[x]=pattern[i];reasons[x]=bit;}
      }
      if(!compatible)continue;
      active.push({id,line,indices:Array.from(indices).filter((_,i)=>pattern[i]),pattern});activeIDs.add(id);
      if(best<=(options.cap??4096))phase[line]=pattern;
      const pr=propagate(next,reasons,seed);
      const jump=pr.bad!==undefined?learn(next,reasons,pr.bad):dfs(next,reasons,pr.results);
      active.pop();activeIDs.delete(id);
      if(answer||stop)return -2;
      if(conflicts>=restartAt)return -2;
      if(jump>=0&&jump<depth)return jump;
    }
    return depth-1;
  }
  while(work<budget&&!answer) {
    restarts++;restartAt=conflicts+40*luby(restarts);
    dfs(root.slice(),reasonRoot.slice(),init.results);
    if(stop)break;
    // Exhaustion without a conflict restart proves this search tree exhausted.
    if(conflicts<restartAt)break;
  }
  return {grid:answer||bestGrid,solved:!!answer,work,nodes,conflicts,restarts,hits,skips,maxDepth,ngs,ngAverage:ngs?ngLen/ngs:0,most};
}
// Boolean block DP for on-demand deletion-minimal implication explanations.
function feasible(a,clue) {
  const n=a.length,bad=new Int16Array(n+1);
  for(let i=0;i<n;i++)bad[i+1]=bad[i]+(a[i]===2);
  let next=new Uint8Array(n+1);next[n]=1;
  for(let i=n-1;i>=0;i--)next[i]=a[i]!==1&&next[i+1]?1:0;
  for(let j=clue.length-1;j>=0;j--) {
    const cur=new Uint8Array(n+1),len=clue[j];
    for(let i=n-1;i>=0;i--) {
      const e=i+len;
      cur[i]=(a[i]!==1&&cur[i+1])||(e<=n&&bad[e]===bad[i]&&(e===n||a[e]!==1)&&next[Math.min(n,e+1)])?1:0;
    }
    next=cur;
  }
  return next[0]!==0;
}
export function solveMinimal(p,budget=200000) {
  const {w,h,cells,clues}=p,N=w*h,L=w+h;
  const g=new Uint8Array(N),level=new Int16Array(N),trail=[],bounds=[0],why=Array(N),phase=new Uint8Array(N);
  const activity=new Float64Array(N),watch=Array.from({length:2*N},()=>[]),clauses=[];
  const dirty=new Uint8Array(L),queue=[],result=Array(L),cache=Array.from({length:L},()=>new Map());
  let qpos=0,tpos=0,depth=0,work=0,nodes=0,conflicts=0,restarts=0,explanations=0,reasonSize=0,minChecks=0,maxLearned=0,sumLearned=0;
  let best=new Uint8Array(N),most=0;
  const literal=(x,v)=>2*x+(v===2?1:0),value=lit=>(lit&1)?2:1;
  function enqueueLine(l){if(!dirty[l]){dirty[l]=1;queue.push(l);}}
  function assign(x,v,reason) {
    if(g[x])return g[x]===v;
    g[x]=v;level[x]=depth;why[x]=reason;trail.push(x);phase[x]=v;
    enqueueLine(Math.floor(x/w));enqueueLine(h+x%w);return true;
  }
  function core(l,state,query=-1) {
    const a=state.slice(),ids=cells[l];
    const known=[];for(let i=0;i<a.length;i++)if(a[i]&&i!==query)known.push(i);
    // Remove late antecedents first, retaining compact earlier implications.
    known.sort((i,j)=>level[ids[j]]-level[ids[i]]);
    for(const i of known) {const v=a[i];a[i]=0;minChecks++;work++;if(feasible(a,clues[l]))a[i]=v;}
    const out=[];for(let i=0;i<a.length;i++)if(a[i]&&i!==query)out.push(literal(ids[i],a[i]));
    explanations++;reasonSize+=out.length;return out;
  }
  function explain(x) {
    const r=why[x];if(Array.isArray(r))return r;
    if(!r)return [];
    const a=r.state.slice();a[r.pos]=3-g[x];const out=core(r.line,a,r.pos);why[x]=out;return out;
  }
  function propagate() {
    while(tpos<trail.length||qpos<queue.length) {
      while(tpos<trail.length) {
        const x=trail[tpos++],lit=literal(x,g[x]),list=watch[lit];let z=0;
        while(z<list.length) {
          const c=list[z];if(c[0]!==lit){const t=c[0];c[0]=c[1];c[1]=t;}
          const other=c[1],ox=other>>1;
          if(g[ox]&&g[ox]!==value(other)){z++;continue;}
          let replacement=-1;
          for(let k=2;k<c.length;k++)if(!g[c[k]>>1]||g[c[k]>>1]!==value(c[k])){replacement=k;break;}
          if(replacement>=0) {
            const t=c[replacement];c[replacement]=c[0];c[0]=t;
            list[z]=list[list.length-1];list.pop();watch[t].push(c);
          } else {
            if(g[ox])return c;
            const reason=c.filter(v=>v!==other);
            assign(ox,3-value(other),reason);z++;
          }
        }
      }
      if(qpos<queue.length) {
        const l=queue[qpos++];dirty[l]=0;work++;
        const a=Uint8Array.from(cells[l],x=>g[x]),key=Array.from(a).join(''),cm=cache[l];
        let d=cm.get(key);if(!d){d=lineDP(a,clues[l]);if(cm.size>=128)cm.delete(cm.keys().next().value);cm.set(key,d);}result[l]=d;
        if(!d.total)return core(l,a);
        for(let i=0;i<a.length;i++)if(!a[i]&&d.force[i])assign(cells[l][i],d.force[i],{line:l,state:a,pos:i});
      }
    }
    queue.length=0;qpos=0;return null;
  }
  function backtrack(target) {
    const keep=bounds[target+1]??trail.length;
    while(trail.length>keep){const x=trail.pop();g[x]=0;why[x]=null;level[x]=0;}
    bounds.length=target+1;depth=target;tpos=trail.length;queue.length=0;qpos=0;dirty.fill(0);
    for(let l=0;l<L;l++)enqueueLine(l);
  }
  for(let l=0;l<L;l++)enqueueLine(l);
  let conflict=propagate(),nextRestart=100;
  while(work<budget) {
    if(conflict) {
      conflicts++;
      if(depth===0)break;
      const seen=new Set(conflict.map(lit=>lit>>1));let count=0;
      for(const x of seen)if(level[x]===depth)count++;
      let scan=trail.length-1;
      while(count>1&&scan>=0) {
        const x=trail[scan--];if(!seen.has(x)||level[x]!==depth)continue;
        seen.delete(x);count--;
        for(const lit of explain(x)) {
          const y=lit>>1;
          if(!seen.has(y)&&level[y]>0){seen.add(y);if(level[y]===depth)count++;}
        }
      }
      const learned=Array.from(seen).filter(x=>level[x]>0).map(x=>literal(x,g[x]));
      if(!learned.length)break;
      learned.sort((a,b)=>level[b>>1]-level[a>>1]);
      maxLearned=Math.max(maxLearned,learned.length);sumLearned+=learned.length;
      for(const lit of learned)activity[lit>>1]+=1;
      if(conflicts%256===0)for(let x=0;x<N;x++)activity[x]*=.5;
      const target=learned.length>1?level[learned[1]>>1]:0;
      backtrack(target);
      clauses.push(learned);
      if(learned.length>1){watch[learned[0]].push(learned);watch[learned[1]].push(learned);}
      const asserting=learned[0];
      assign(asserting>>1,3-value(asserting),learned.slice(1));
      if(conflicts>=nextRestart) {
        restarts++;nextRestart=conflicts+100*luby(restarts+1);backtrack(0);
        // Unit clauses survive all restarts.
        for(const c of clauses)if(c.length===1)assign(c[0]>>1,3-value(c[0]),[]);
      }
      conflict=propagate();continue;
    }
    if(trail.length>most){most=trail.length;best=g.slice();}
    if(trail.length===N)return {grid:g,solved:valid(p,g),work,nodes,conflicts,restarts,explanations,meanReason:reasonSize/Math.max(1,explanations),meanLearned:sumLearned/Math.max(1,conflicts),maxLearned,minChecks,most};
    let line=-1,score=Infinity;
    for(let l=0;l<L;l++)if(cells[l].some(x=>!g[x])&&result[l].total<score){score=result[l].total;line=l;}
    if(line<0)break;
    let pos=-1,bestScore=-1;
    for(let i=0;i<cells[line].length;i++) {
      const x=cells[line][i];if(g[x])continue;
      const s=Math.abs(result[line].prob[i]-.5)+.015*Math.log1p(activity[x]);
      if(s>bestScore){bestScore=s;pos=i;}
    }
    const x=cells[line][pos],v=phase[x]|| (result[line].prob[pos]>=.5?1:2);
    depth++;bounds[depth]=trail.length;nodes++;assign(x,v,null);conflict=propagate();
  }
  return {grid:best,solved:false,work,nodes,conflicts,restarts,explanations,meanReason:reasonSize/Math.max(1,explanations),meanLearned:sumLearned/Math.max(1,conflicts),maxLearned,minChecks,most};
}

export function selftest() {
  let seed=918273;
  const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
  for(let trial=0;trial<10000;trial++) {
    const n=1+rnd()%11,target=Uint8Array.from({length:n},()=>1+rnd()%2),clue=cluesOf(target);
    const a=Uint8Array.from(target,v=>rnd()%3===0?v:0);
    if(trial%4===0)a[rnd()%n]=1+rnd()%2;
    const count=new Int32Array(n);let total=0;
    for(let bits=0;bits<(1<<n);bits++) {
      const g=Uint8Array.from({length:n},(_,i)=>(bits>>i&1)?1:2);
      if(g.some((v,i)=>a[i]&&a[i]!==v)||cluesOf(g).join(',')!==clue.join(','))continue;
      total++;g.forEach((v,i)=>{if(v===1)count[i]++;});
    }
    const d=lineDP(a,clue);
    if(feasible(a,clue)!==(total>0))throw Error('Boolean DP feasibility');
    if(d.total!==total)throw Error('DP count '+JSON.stringify({a:[...a],clue,total,actual:d.total}));
    if(total)for(let i=0;i<n;i++){
      const f=count[i]===0?2:count[i]===total?1:0;
      if(f!==d.force[i]||Math.abs(d.prob[i]-count[i]/total)>1e-8)throw Error('DP support/marginal');
    }
    if(total&&trial<1000) {
      const source=arrangementSource(a,clue),seen=new Set();let g;
      while((g=source.next())){if(cluesOf(g).join(',')!==clue.join(',')||g.some((v,i)=>a[i]&&a[i]!==v))throw Error('Unrank');seen.add([...g].join(''));}
      if(seen.size!==total)throw Error('Unrank missing');
    }
  }
  console.log('DP: 10000/10000 exact counts, supports and marginals; lazy unranking verified');
}
function main() {
  const args=process.argv.slice(2);
  if(args[0]==='--selftest'){selftest();return;}
  const one=args.indexOf('--one'),bi=args.indexOf('--budget');
  const budgetFor=p=>bi>=0?+args[bi+1]:(p.w*p.h<=2500?850000:120000);
  const options={reason:args.includes('--full-reasons')?'full':'touch',cap:args.includes('--cell')?0:4096};
  const solver=args.includes('--line')?solve:solveMinimal;
  if(one>=0) {
    const p=parse(fs.readFileSync(args[one+1],'utf8')),r=solver(p,budgetFor(p),options);
    console.log(JSON.stringify({...r,grid:undefined}));
    if(r.solved)console.log(Array.from({length:p.h},(_,y)=>Array.from(r.grid.slice(y*p.w,(y+1)*p.w),v=>v===1?'#':'.').join('')).join('\n'));
    return;
  }
  const input=args[0]||process.env.MAKEFUN_INPUT_DIR||'/input',output=args[1]||process.env.MAKEFUN_OUTPUT_DIR||'/output';
  for(const id of fs.readdirSync(input).sort()) {
    const file=path.join(input,id,'puzzle.txt');if(!fs.existsSync(file))continue;
    const p=parse(fs.readFileSync(file,'utf8')),r=solver(p,budgetFor(p),options);
    fs.mkdirSync(path.join(output,id),{recursive:true});
    fs.writeFileSync(path.join(output,id,'solution.txt'),Array.from({length:p.h},(_,y)=>Array.from(r.grid.slice(y*p.w,(y+1)*p.w),v=>v===1?'#':'.').join('')).join('\n')+'\n');
    console.error(id,JSON.stringify({...r,grid:undefined}));
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
