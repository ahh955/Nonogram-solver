import fs from 'node:fs';
import path from 'node:path';

let lineWork=0, residualWork=0;

// Each automaton path is one clue-consistent line, including required gaps.
class Line {
  n; clue; zero; one; accept; S; F; B; marginal; cavity; supports; count=0;
  constructor(n, clue) {
    this.n=n; this.clue=clue;
    const z=[],o=[]; const state=()=>{z.push(-1);o.push(-1);return z.length-1;};
    let gap=state(), last=-1;
    for(const len of clue){
      z[gap]=gap;
      let prev=gap;
      for(let j=0;j<len;j++){const next=state();o[prev]=next;prev=next;}
      last=prev;const next=state();z[prev]=next;gap=next;
    }
    z[gap]=gap;
    this.zero=Int32Array.from(z);this.one=Int32Array.from(o);this.S=z.length;
    this.accept=new Uint8Array(this.S);this.accept[gap]=1;if(last>=0)this.accept[last]=1;
    this.F=new Float64Array((n+1)*this.S);this.B=new Float64Array((n+1)*this.S);
    this.supports=new Uint8Array(n);this.marginal=new Float64Array(n);this.cavity=new Float64Array(n);
  }
  run(w){
    const {n,S,F,B,zero:z,one:o}=this;
    lineWork+=n*S;
    F.fill(0);B.fill(0);F[0]=1;let count=1;
    for(let i=0;i<n;i++){
      const a=i*S,b=a+S,p=w[i];let sum=0;
      for(let s=0;s<S;s++){const v=F[a+s];if(z[s]>=0)F[b+z[s]]+=v*(1-p);if(o[s]>=0)F[b+o[s]]+=v*p;}
      for(let s=0;s<S;s++)sum+=F[b+s];
      if(!sum){this.count=0;return false;}
      count*=sum;for(let s=0;s<S;s++)F[b+s]/=sum;
    }
    let end=0;for(let s=0;s<S;s++){B[n*S+s]=this.accept[s];end+=F[n*S+s]*this.accept[s];}
    this.count=count*end;if(!end)return false;
    for(let i=n-1;i>=0;i--){
      const a=i*S,b=a+S,p=w[i];let sum=0;
      for(let s=0;s<S;s++){let v=0;if(z[s]>=0)v+=(1-p)*B[b+z[s]];if(o[s]>=0)v+=p*B[b+o[s]];B[a+s]=v;sum+=v;}
      if(sum)for(let s=0;s<S;s++)B[a+s]/=sum;
      let u=0,v=0;
      for(let s=0;s<S;s++){if(z[s]>=0)u+=F[a+s]*B[b+z[s]];if(o[s]>=0)v+=F[a+s]*B[b+o[s]];}
      this.supports[i]=(u*(1-p)>0?1:0)|(v*p>0?2:0);
      this.marginal[i]=v*p/(u*(1-p)+v*p);
      this.cavity[i]=Math.max(-30,Math.min(30,Math.log(v)-Math.log(u)));
    }
    return true;
  }
}
function clues(a){const c=[];let n=0;for(const v of a){if(v)n++;else if(n){c.push(n);n=0;}}if(n)c.push(n);return c;}
function parse(text){const lines=text.trim().split(/\r?\n/);const [w,h]=lines[0].trim().split(/\s+/).map(Number);const c=lines.slice(1).map(s=>s.trim().split(/\s+/).map(Number).filter(x=>x>0));return {w,h,rows:c.slice(0,h),cols:c.slice(h,h+w)};}
function model(p){const {w,h}=p;return [...p.rows.map((c,r)=>({dp:new Line(w,c),ids:Int32Array.from({length:w},(_,i)=>r*w+i),row:true})),...p.cols.map((c,col)=>({dp:new Line(h,c),ids:Int32Array.from({length:h},(_,i)=>i*w+col),row:false}))];}
function matches(a,start,step,n,clue){
  let block=0,run=0;
  for(let j=0;j<=n;j++){
    if(j<n&&a[start+j*step]>0)run++;
    else if(run){if(block>=clue.length||run!==clue[block++])return false;run=0;}
  }
  return block===clue.length;
}
function violations(p,a){
  let bad=0;
  for(let r=0;r<p.h;r++)if(!matches(a,r*p.w,1,p.w,p.rows[r]))bad++;
  for(let c=0;c<p.w;c++)if(!matches(a,c,p.w,p.h,p.cols[c]))bad++;
  return bad;
}
function propagate(p,lines,fixed,start=null){
  const weights=new Float64Array(Math.max(p.w,p.h)),queue=start?start.slice():Array.from({length:lines.length},(_,i)=>i),dirty=new Uint8Array(lines.length);
  for(const q of queue)dirty[q]=1;
  for(let head=0;head<queue.length;head++){
    const index=queue[head],l=lines[index];dirty[index]=0;
    for(let j=0;j<l.ids.length;j++){const v=fixed[l.ids[j]];weights[j]=v<0?.5:v;}
    if(!l.dp.run(weights))return false;
    for(let j=0;j<l.ids.length;j++){
      const id=l.ids[j],v=l.dp.supports[j];
      if(fixed[id]<0&&(v===1||v===2)){
        fixed[id]=v===2?1:0;const other=l.row?p.h+(id%p.w):Math.floor(id/p.w);
        if(!dirty[other]){dirty[other]=1;queue.push(other);}
      }
    }
  }
  return true;
}
function finish(p,result,budget=10000){
  const {lines,belief}=result;let nodes=0;
  function dfs(fixed,start=null){
    if(++nodes>budget||residualWork>=300000000)return null;
    const before=lineWork,ok=propagate(p,lines,fixed,start);
    residualWork+=lineWork-before;
    if(!ok)return null;
    let id=-1,score=-1;
    for(let i=0;i<fixed.length;i++)if(fixed[i]<0){const s=Math.abs(belief[i]-.5);if(s>score){score=s;id=i;}}
    if(id<0)return violations(p,fixed)===0?fixed:null;
    const prefer=belief[id]>.5?1:0;
    for(const v of [prefer,1-prefer]){const next=fixed.slice();next[id]=v;const found=dfs(next,[Math.floor(id/p.w),p.h+id%p.w]);if(found)return found;if(nodes>budget||residualWork>=300000000)break;}
    return null;
  }
  for(const threshold of [.99,.999999,1-1e-10,1]){
    const fixed=result.fixed.slice();
    if(threshold<1)for(let i=0;i<fixed.length;i++){const b=belief[i];if(b>=threshold||b<=1-threshold)fixed[i]=b>.5?1:0;}
    const found=dfs(fixed);if(found)return {grid:found,nodes,threshold};if(nodes>budget||residualWork>=300000000)break;
  }
  return {grid:null,nodes};
}
function relax(p,iterations=200,alpha=.5,report=null){
  const lines=model(p),N=p.w*p.h, fixed=new Int8Array(N).fill(-1);
  propagate(p,lines,fixed);
  const R=new Float64Array(N),C=new Float64Array(N),weights=new Float64Array(Math.max(p.w,p.h)),a=new Uint8Array(N),belief=new Float64Array(N);
  let best=Infinity,bestGrid=a.slice();
  for(let it=1;it<=iterations;it++){
    for(const l of lines){const incoming=l.row?C:R,out=l.row?R:C;
      for(let j=0;j<l.ids.length;j++){const id=l.ids[j];weights[j]=fixed[id]>=0?fixed[id]:Math.max(1e-6,Math.min(1-1e-6,1/(1+Math.exp(-incoming[id]))));}
      if(!l.dp.run(weights))continue;
      for(let j=0;j<l.ids.length;j++){const id=l.ids[j];if(fixed[id]<0)out[id]=(1-alpha)*out[id]+alpha*l.dp.cavity[j];}
    }
    for(let id=0;id<N;id++){belief[id]=fixed[id]>=0?fixed[id]:1/(1+Math.exp(-R[id]-C[id]));a[id]=belief[id]>.5?1:0;}
    const bad=violations(p,a);if(bad<best){best=bad;bestGrid.set(a);}
    if(report&&(it===1||it%10===0||!bad))report(it,a,bad,belief);
    if(!bad)break;
  }
  return {grid:bestGrid,bad:best,belief,fixed,lines};
}
let seed=123456789;
function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;}
function selftest(){
  let tests=0;
  for(let t=0;t<3000;t++){
    const n=1+Math.floor(rand()*11),a=Array.from({length:n},()=>rand()<.51?1:0),c=clues(a),dp=new Line(n,c),w=Float64Array.from({length:n},()=>.03+.94*rand());
    if(t%5===0)w[Math.floor(rand()*n)]=rand()<.5?0:1;
    const z0=new Float64Array(n),z1=new Float64Array(n),support=new Uint8Array(n);let Z=0;
    for(let mask=0;mask<(1<<n);mask++){
      const b=Array.from({length:n},(_,i)=>(mask>>i)&1);if(clues(b).join()!=c.join())continue;
      let weight=1;for(let i=0;i<n;i++)weight*=b[i]?w[i]:1-w[i];Z+=weight;
      for(let i=0;i<n;i++){let cavity=1;for(let j=0;j<n;j++)if(j!==i)cavity*=b[j]?w[j]:1-w[j];if(b[i])z1[i]+=cavity;else z0[i]+=cavity;if(weight>0)support[i]|=1<<b[i];}
    }
    const ok=dp.run(w);if(ok!==(Z>0)||Math.abs(Z-dp.count)>1e-11)throw Error('partition '+t);
    if(ok)for(let i=0;i<n;i++){
      const m=z1[i]*w[i]/Z,expected=Math.max(-30,Math.min(30,Math.log(z1[i])-Math.log(z0[i])));
      if(Math.abs(dp.marginal[i]-m)>1e-9||Math.abs(dp.cavity[i]-expected)>1e-8||(dp.supports[i]!==support[i]))throw Error('marginal/cavity/support '+t+' '+i);
    }
    tests++;
  }
  for(const [text,w,h] of [['1 1\r\n0  \r\n0\r\n',1,1],['1 1\n1\n1\n',1,1]]){const p=parse(text);if(p.w!==w||p.h!==h||relax(p,2).bad)throw Error('parse/edge');}
  console.log('selftest passed:',tests,'brute-force weighted partitions, supports, marginals, cavity messages; empty/full/1x1/CRLF/trailing spaces');
}
function experiment(){
  for(const [w,h] of [[60,60],[65,65],[69,67]]){
    const planted=Uint8Array.from({length:w*h},()=>rand()<.51?1:0);
    const p={w,h,rows:Array.from({length:h},(_,r)=>clues(planted.slice(r*w,(r+1)*w))),cols:Array.from({length:w},(_,c)=>clues(Array.from({length:h},(_,r)=>planted[r*w+c])))};
    console.log('planted',w,h);
    const result=relax(p,200,.5,(it,a,bad)=>{let correct=0;for(let i=0;i<a.length;i++)correct+=a[i]===planted[i]?1:0;console.log(JSON.stringify({it,accuracy:correct/a.length,violated:bad}));});
    const done=finish(p,result);console.log("finish",done.grid?violations(p,done.grid):"failed",done.nodes,done.threshold);
    for(const threshold of [0.9,0.99,0.999,0.999999,1-1e-10]){let locked=0,wrong=0;const fixed=result.fixed.slice();for(let i=0;i<fixed.length;i++){const b=result.belief[i];if(b<threshold&&b>1-threshold)continue;fixed[i]=b>.5?1:0;locked++;if(fixed[i]!==planted[i])wrong++;}const ok=propagate(p,result.lines,fixed);console.log({threshold,locked,wrong,ok,left:fixed.reduce((n,v)=>n+(v<0),0)});}
  }
}
if(process.argv.includes('--selftest'))selftest();
else if(process.argv.includes('--experiment'))experiment();
else {
  const local=process.argv.indexOf('--local');
  const input=local>=0?process.argv[local+1]:(process.env.MAKEFUN_INPUT_DIR||'/input'),output=local>=0?process.argv[local+2]:(process.env.MAKEFUN_OUTPUT_DIR||'/output');
  for(const id of fs.readdirSync(input).sort()){
    const file=path.join(input,id,'puzzle.txt');if(!fs.existsSync(file))continue;
    const p=parse(fs.readFileSync(file,'utf8'));
    const lines=model(p),fixed=new Int8Array(p.w*p.h).fill(-1);
    propagate(p,lines,fixed);
    let grid=fixed,nodes=0,bad=0;
    if(fixed.some(v=>v<0)){
      const result=relax(p,200,.5);
      bad=result.bad;grid=result.grid;
      if(bad){const done=finish(p,result,20000);nodes=done.nodes;if(done.grid)grid=done.grid;}
    }
    const violated=violations(p,grid);
    fs.mkdirSync(path.join(output,id),{recursive:true});
    let text='';for(let r=0;r<p.h;r++){for(let c=0;c<p.w;c++)text+=grid[r*p.w+c]>0?'#':'.';text+='\n';}
    fs.writeFileSync(path.join(output,id,'solution.txt'),text);
    console.error(JSON.stringify({id,solved:violated===0,violated,bpViolated:bad,nodes,residualWork}));
  }
}
