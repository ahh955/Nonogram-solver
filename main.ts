import fs from 'node:fs';
let W=0,L=30000;
let F=(s,c)=>{
  let n=s.length,k=c.length,f=[];
  for(let i=0;i<=n;i++)f[i]=Array(k+1).fill(0);
  f[0][0]=1;
  for(let i=1;i<=n;i++)for(let j=0;j<=k;j++){
    if(s[i-1]!='#'&&f[i-1][j])f[i][j]=1;
    if(j&&i>=c[j-1]&&!s.slice(i-c[j-1],i).includes('.')){let p=i-c[j-1];if(!p?f[0][j-1]:s[p-1]!='#'&&f[p-1][j-1])f[i][j]=1}
  }
  return f;
};
let R=(s,c)=>{
  let n=s.length,C=c[0]?c:[],k=C.length,f=F(s,C),r=[...s].reverse().join(''),g=F(r,[...C].reverse());
  if(!f[n][k])throw 0;
  let t='';
  for(let p=0;p<n;p++){
    if(s[p]!='?'){t+=s[p];continue}
    let e=0;for(let j=0;j<=k;j++)if(f[p][j]&&g[n-p-1][k-j]){e=1;break}
    if(!e){t+='#';continue}
    let d=0;
    for(let j=0;j<k&&!d;j++){let l=C[j];for(let a=p-l+1;a<=p;a++){if(a<0||a+l>n||s.slice(a,a+l).includes('.'))continue;let q=a==0?f[0][j]:(s[a-1]!='#'&&f[a-1][j]);if(!q)continue;let e2=a+l,u=n-(e2+1);if(u<0)u=0;if((e2>=n||s[e2]!='#')&&g[u][k-j-1]){d=1;break}}}
    t+=d?'?':'.';
  }
  W++;return t;
};
let T=g=>g[0].split('').map((_,c)=>g.map(r=>r[c]).join(''));
let P=(g,r,c)=>{let x=g.map((y,i)=>R(y,r[i]));x=T(x);x=x.map((y,i)=>R(y,c[i]));return T(x)};
let S=(g,r,c)=>{
  if(W>L)throw 1;
  let x=g;
  for(;;){let y=P(x,r,c);if(y+''==x+'')break;x=y}
  let a=-1,b=-1;
  for(let i=0;i<x.length;i++){let j=x[i].indexOf('?');if(j>=0){a=i;b=j;break}}
  if(a<0)return x;
  for(let v of['#','.']){
    let y=x.slice();y[a]=x[a].slice(0,b)+v+x[a].slice(b+1);
    try{return S(y,r,c)}catch(e){if(e===1)throw e}
  }
  throw 0;
};
let I=process.env.MAKEFUN_INPUT_DIR||'/input',O=process.env.MAKEFUN_OUTPUT_DIR||'/output';
L=+process.env.NONO_WORK||30000;
for(let d of fs.readdirSync(I).sort()){
  let t=fs.readFileSync(I+'/'+d+'/puzzle.txt','utf8').trimEnd().split('\n');
  let z=t[0].match(/\d+/g).map(Number),w=z[0],h=z[1],r=[],c=[];
  for(let i=0;i<h;i++)r.push(t[1+i].match(/\d+/g).map(Number));
  for(let j=0;j<w;j++)c.push(t[1+h+j].match(/\d+/g).map(Number));
  W=0;
  let g=Array.from({length:h},()=>'?'.repeat(w)),s=0;
  try{g=S(g,r,c);s=!g.some(y=>y.includes('?'))}catch(e){s=0}
  fs.mkdirSync(O+'/'+d,{recursive:true});
  fs.writeFileSync(O+'/'+d+'/solution.txt',g.map(y=>y.replace(/\?/g,'.')).join('\n')+'\n');
}
