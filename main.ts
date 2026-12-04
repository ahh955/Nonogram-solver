import*as f from'node:fs'
let I=process.argv[2]||process.env.MAKEFUN_INPUT_DIR||'/input',O=process.argv[3]||process.env.MAKEFUN_OUTPUT_DIR||'/output'
for(let id of f.readdirSync(I).sort()){
let t=f.readFileSync(I+'/'+id+'/puzzle.txt','utf8').split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number)),[w,h]=t.shift(),n=w*h,R=new Float64Array(n),C=R.slice(),H=R.slice(),L=t.slice(0,w+h).map((a,k)=>{let s=[0];for(let b of a)if(b)s.push(...Array(b).fill(1),0);let m=s.length,l=k<h?w:h;return{s,m,l,F:new Float64Array((l+1)*m),B:new Float64Array(m),T:new Float64Array(m),p:new Float64Array(l)}})
let A=(k,U,V)=>{let{s,m,l,F,B,T,p}=L[k],o=k<h?k*w:k-h,d=k<h?1:w;B.fill(0);F[0]=1
for(let i=0;i<l;i++){let j=o+i*d,x=V[j]+H[j];p[i]=Math.max(1e-9,Math.min(1-1e-9,1/(1+Math.exp(-x))));let z=0;for(let a=0;a<m;a++){let v=((s[a]?0:F[i*m+a])+(a?F[i*m+a-1]:0))*(s[a]?p[i]:1-p[i]);F[(i+1)*m+a]=v;z+=v}for(let a=0;a<m;a++)F[(i+1)*m+a]/=z}
B[m-1]=1;if(m>1)B[m-2]=1
for(let i=l;i--;){let z=0,x=0,y=0;for(let a=0;a<m;a++){let v=((s[a]?0:F[i*m+a])+(a?F[i*m+a-1]:0))*B[a];if(s[a])x+=v;else y+=v;v=(s[a]?0:(1-p[i])*B[a])+(a+1<m?(s[a+1]?p[i]:1-p[i])*B[a+1]:0);T[a]=v;z+=v}let j=o+i*d;U[j]=(U[j]+Math.log((x+1e-100)/(y+1e-100)))/2;for(let a=0;a<m;a++)T[a]/=z;let Q=B;B=T;T=Q}}
let g
for(let q=0;q<1000;q++){let e=q<400?q:q-400;for(let k=0;k<w+h;k++)A(k,k<h?R:C,k<h?C:R);for(let j=0;j<n;j++)H[j]=(q<400?0:3*Math.sin(j*123)*Math.max(0,1-e/200))+(e/2000)*(R[j]+C[j]+H[j]);if(q==399||q==999){g=Array.from(R,(r,j)=>r+C[j]+H[j]>0?'#':'.');if(L.every((a,k)=>((Array.from({length:a.l},(_,i)=>g[k<h?k*w+i:k-h+i*w]).join('').match(/#+/g)||[]).map(x=>x.length).join()==t[k].filter(x=>x>0).join())))break;R.fill(0);C.fill(0);H.fill(0)}}
f.mkdirSync(O+'/'+id,{recursive:true});f.writeFileSync(O+'/'+id+'/solution.txt',Array.from({length:h},(_,y)=>g.slice(y*w,(y+1)*w).join('')).join('\n')+'\n')
}
