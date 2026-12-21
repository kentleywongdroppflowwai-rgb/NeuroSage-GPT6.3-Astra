// Pure local analysis for the 512 Hz MindWave recorder. No external requests.
function analyzeCSV(text){
 const lines=text.trim().split(/\r\n|\n|\r/);
 const header=lines.shift()||'';
 const sep=header.includes('\t')?'\t':header.includes(';')?';':',';
 const fields=line=>line.split(sep).map(v=>v.trim().replace(/^"(.*)"$/,'$1'));
 const names=fields(header).map(v=>v.toLowerCase());
 const col=names.indexOf('raw_eeg'),time=names.findIndex(s=>s.startsWith('time_sec')),num=names.findIndex(s=>s.startsWith('sample_n'));
 if(col<0||names.lastIndexOf('raw_eeg')!==col)throw Error('Expected one column called raw_eeg. Use the original MindWave CSV.');
 const fs=512,N=fs*5;
 const samples=new Float64Array(lines.length);
 let t0,n0;
 for(let i=0;i<lines.length;i++){
   const f=fields(lines[i]);
   const value=j=>{
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(f[j])||!Number.isFinite(+f[j]))throw Error('Missing or invalid number on line '+(i+2));
    return +f[j];
   };
   if(f.length!==names.length)throw Error('Column count changed on line '+(i+2));
   samples[i]=value(col);
   if(Math.abs(samples[i])>32768)throw Error('Expected raw MindWave counts on line '+(i+2));
   if(num>=0){
    const n=value(num);if(!i)n0=n;
    if(n!==n0+i)throw Error('Sample gap on line '+(i+2)+'. Choose a continuous recording.');
   }
   if(time>=0){
    const t=value(time);if(!i)t0=t;
    if(Math.abs(t-t0-i/fs)>.0011)throw Error('Timing mismatch on line '+(i+2)+'. Expected 512 Hz and time in seconds.');
   }
 }
 if(samples.length<N)throw Error('Record at least 5 seconds (2,560 samples at 512 Hz).');
 const rows=[],trace=[];
 for(let i=0;i<700;i++){
   const v=samples.subarray(Math.floor(i*samples.length/700),Math.floor((i+1)*samples.length/700));
   trace.push([Math.min(...v),Math.max(...v)]);
 }
 for(let i=0;i+N<=samples.length;i+=N){
   const w=samples.slice(i,i+N);
   const counts=new Uint32Array(8);
   let valid=0,repeats=0;
   for(let j=1;j<N;j++){
     const a=w[j-1],b=w[j],c=w[j+1];
     if(a===b)repeats++;
     if(j===N-1||a===b||b===c||a===c)continue;
     counts[4*(a>b)+2*(a>c)+(b>c)]++;valid++;
   }
   const entropy=counts.reduce((h,n)=>n?h-(n/valid)*Math.log(n/valid):h,0);
   const median=x=>{const a=x.slice().sort();return (a[N/2-1]+a[N/2])/2;};
   const mid=median(w),dev=w.map(x=>Math.abs(x-mid)),mad=median(dev);
   const flag=!mad||repeats>(N-1)/2?'Flat / repeated':Math.max(...dev)>8*1.4826*mad?'Large transient':'No flag';
   rows.push({'Start (s)':i/fs,'Valid motifs':valid,'Tied motifs (%)':100*(1-valid/(N-2)),PE:valid?entropy/Math.log(6):null,flag,power:power512(w)});
 }
 return {rows,trace,n:samples.length,fs};
}
// One complete 2048-sample Welch segment fits each five-second window.
function power512(w){
 const n=2048,re=w.slice(0,n),im=new Float64Array(n);
 const mean=re.reduce((a,b)=>a+b,0)/n;
 let energy=0;
 for(let i=0;i<n;i++){
   const h=.5-.5*Math.cos(2*Math.PI*i/n);
   re[i]=(re[i]-mean)*h;energy+=h*h;
 }
 for(let i=1,j=0;i<n;i++){
   let b=n>>1;
   while(j&b){j^=b;b>>=1;}
   j^=b;
   if(i<j)[re[i],re[j]]=[re[j],re[i]];
 }
 for(let size=2;size<=n;size*=2){
   for(let j=0;j<size/2;j++){
     const u=Math.cos(-2*Math.PI*j/size),v=Math.sin(-2*Math.PI*j/size);
     for(let k=j;k<n;k+=size){
       const q=k+size/2,r=re[q]*u-im[q]*v,s=re[q]*v+im[q]*u;
       re[q]=re[k]-r;im[q]=im[k]-s;re[k]+=r;im[k]+=s;
     }
   }
 }
 const powers=[0,0,0,0];
 for(let k=4;k<120;k++)powers[k<16?0:k<32?1:k<52?2:3]+=2*(re[k]**2+im[k]**2)/(n*energy);
 return powers;
}
if(typeof module!=='undefined'&&module.exports)module.exports=analyzeCSV;
