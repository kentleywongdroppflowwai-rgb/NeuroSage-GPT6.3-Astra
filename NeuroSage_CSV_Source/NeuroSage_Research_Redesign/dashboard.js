'use strict';
const $=id=>document.getElementById(id);
const pilot=DATA.pilot, report=DATA.evaluation; let local=DATA.private;
const pct=n=>(100*n).toFixed(1)+'%';
const dec=n=>n.toFixed(3);
const ci=(a,fmt=dec)=>fmt(a[0])+' ['+fmt(a[1])+', '+fmt(a[2])+']';
const methods=text=>'<details><summary>Methods &amp; interpretation</summary>'+text+'</details>';
const card=(name,plain,content,detail)=>'<article><h2>'+name+'</h2><p>'+plain+'</p>'+content+methods(detail)+'</article>';
const intro=(num,name,title)=>'<div class="eyebrow">'+num+' &nbsp; / &nbsp; '+name+'</div><h1>'+title+'</h1>';
const table=(columns,rows)=>'<div class="scroll" tabindex="0"><table><thead><tr>'+columns.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
const sites='Fp1 Fp2 F7 F3 Fz F4 F8 T7 C3 Cz C4 T8 P7 P3 Pz P4 P8 O1 O2'.split(' ');
const roles={
 Fp:['Frontopolar','Near the forehead. Blinking or adjusting the headset can create large changes here.'],
 F:['Frontal','Nearby networks contribute to planning, such as deciding which errand to do first.'],
 C:['Central','Nearby sensorimotor areas help coordinate movement, like picking up a cup.'],
 P:['Parietal','Nearby areas help combine touch and spatial information when reaching for a key.'],
 T:['Temporal','Nearby networks help process sounds, such as recognizing a familiar voice.'],
 O:['Occipital','Nearby visual areas process shapes and light. Closing your eyes can change posterior alpha.']
};
let selected='Fp1',highlight=()=>{};
function inspect(site){
 const [region,role]=roles[site.startsWith('Fp')?'Fp':site[0]];
 const r=report?.sites[site];
 const status=site==='Fp1'?(local?'● Recorded forehead channel':'● Forehead input · reference layout'):
 r?'◇ Estimated alpha power · benchmark only':'◇ Unmeasured · awaiting evaluation';
 $('inspect').innerHTML='<div class="'+(site==='Fp1'?'mint':'gold')+'">'+status+'</div><h2>'+site+' · '+region+'</h2><p>'+role+'</p>'+
 (r?'<strong>R² '+ci(r)+'</strong><p>'+(r[1]>0?'The average estimate beat the within-person mean across this interval.':'The interval includes zero or worse performance. Treat this site cautiously.')+'</p>':'')+
 methods('Scalp locations are approximate. The highlight marks a nearby surface, without localizing a mental process. Solid teal identifies the sensor position only. Hollow diamonds are targets. Their fill and glow increase with positive held-out R² and shrink with wider intervals. No personal prediction confidence is available.');
 highlight(site);
}
for(const s of sites){
 const b=document.createElement('button');
 b.textContent=s;b.dataset.site=s;b.setAttribute('aria-pressed',s===selected);
 b.onclick=()=>choose(s);b.onmouseenter=()=>inspect(s);b.onmouseleave=()=>inspect(selected);
 $('electrodes').append(b);
}
function choose(s){
 selected=s;
 document.querySelectorAll('[data-site]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.site===s));
 inspect(s);
}
inspect(selected);
function navigate(page){
 document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==page);
 document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===page));
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
navigate('atlas');
const masks=[1,3,5,19];
const intervalNote=' Brackets give 95% percentile intervals from 3,000 resamples of 24 test participants, with the fitted models held fixed. These intervals describe group averages only.';
$('ladder').innerHTML=card('How much does each sensor add?',report?
 'Compare the same 14 hidden sites below. Negative R² means the model did worse than using each person’s average.':
 'The pilot contains one channel per person. We need simultaneous recordings to check the other sites, like covering instruments in a recording and comparing estimates with the original tracks.',
 table(['Visible inputs','Hidden sites','Mean R² [95% interval]'],masks.map((k,i)=>[['Fp1','+ Fp2, Cz','+ O1, Pz','All 19'][i]+' ('+k+')',19-k,k===19?'Direct observation':report?ci(report.ladder[k]):'Awaiting test'])),
 'The frozen base encoder sees only visible channels. Ridge regression estimates 8–13 Hz power divided by 1–30 Hz power per 8 s window. Compare mean within-person R² on the same 14 targets. The inspector uses all 18 Fp1-only targets. Zero is the within-person mean reference, not a random accuracy score. '+(report?report.windows+' retained test windows.':'Planned split of 40 fit, 24 calibration, 24 test.')+intervalNote);
function chart(rows,base,title){
 const x=v=>140+v*540;
 const h=76+rows.length*47;
 const line=(x1,y1,x2,y2,color,dash='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="'+dash+'"/>';
 let g='<div class="scroll" tabindex="0"><svg class="chart" viewBox="0 0 720 '+h+'" role="img" aria-label="'+title+'" fill="#ddeefb" font-size="15">';
 for(let n of [0,.25,.5,.75,1])g+=line(x(n),30,x(n),h-30,'#344a5a')+'<text x="'+x(n)+'" y="'+(h-9)+'" text-anchor="middle">'+n*100+'%</text>';
 g+=line(x(base),29,x(base),h-30,'#ffda8a','6 6')+'<text x="'+x(base)+'" y="19" text-anchor="middle" fill="#ffda8a">50% chance</text>';
 rows.forEach(([label,[m,l,u]],i)=>{
  let y=53+i*47,c=i%2?'#c5afff':'#6cebd5';
  g+='<text x="0" y="'+(y+5)+'">'+label+'</text>'+line(x(l),y,x(u),y,c)+line(x(l),y-7,x(l),y+7,c)+line(x(u),y-7,x(u),y+7,c);
  g+=i%2?'<rect x="'+(x(m)-6)+'" y="'+(y-6)+'" width="12" height="12" fill="'+c+'"/>':'<circle cx="'+x(m)+'" cy="'+y+'" r="7" fill="'+c+'"/>';
 });
 return g+'</svg></div>'+table(['Series','Value [95% interval]'],rows.map(([name,a])=>[name,ci(a,pct)]));
}
const a=pilot.spectral,b=pilot.combined;
$('pilot').innerHTML=intro('02','Clinical EEG · 65 people','Did complexity help?')+
 card('One more correct classification','Adding PE raised balanced accuracy by '+((b.score-a.score)*100).toFixed(2)+' percentage points. Both intervals cross the coin-flip line. The gain could be sampling variation.',
 chart([['Power',[a.score,...a.ci]],['Power + PE',[b.score,...b.ci]]],.5,'Balanced accuracy on clinical EEG')+
 '<p>Paired gain interval <strong>'+pilot.gain.map(x=>(x*100).toFixed(1)).join(' to ')+' percentage points</strong>. Correct classifications rose from '+a.correct+' to '+b.correct+' out of 65.</p>',
 'Fp1, 500 Hz, first 60 s (30,000 samples per person), twelve 5 s windows. Five stratified participant folds with training-fold scaling and balanced logistic regression. Balanced accuracy averages the two group recall rates. Bars are 95% intervals from 5,000 paired, group-stratified resamples of fixed out-of-fold predictions. They omit retraining variability. No independent validation.')+
 card('Overlapping rhythms','Both groups contain similar ordering patterns, like two playlists with similar mixtures of rising and falling melodies. A single score cannot distinguish people reliably.',
 table(['Group','People','Median PE','Observed range'],['A','C'].map(k=>{
 const v=pilot.pe[k];
 return [k==='A'?'Alzheimer’s group':'Control group',v.n,dec(v.median),dec(v.low)+' – '+dec(v.high)]})),
 'Each person contributes the median normalized permutation entropy of 12 windows. The range gives observed extremes, not an uncertainty interval. No chance level applies to this descriptive statistic. See Methods for the difference from fuzzy entropy.');
function session(){
 const rows=local.rows, count=rows.filter(r=>r.flag!=='No flag').length;
 const bands=['Delta','Theta','Alpha','Beta'];
 const totals=bands.map((_,i)=>rows.reduce((sum,r)=>sum+r.power[i],0));
 const top=bands[totals.indexOf(Math.max(...totals))];
 const lo=Math.min(...local.trace.flat()),hi=Math.max(...local.trace.flat());
 const y=v=>20+150*(hi-v)/(hi-lo||1);
 const graph='<div class="scroll"><svg class="chart" viewBox="0 0 710 205" role="img" aria-label="Signal envelope over time">'+local.trace.map(([l,h],i)=>'<path stroke="#70efda" stroke-width="1.2" d="M'+(i+4)+' '+y(l)+'V'+(y(h)-.7)+'"/>').join('')+'<text x="4" y="197" fill="white">0 s</text><text x="700" text-anchor="end" y="197" fill="white">'+(local.n/local.fs).toFixed(2)+' s</text></svg></div>';
 return card('Recorded waveform','Range '+lo.toFixed(1)+' to '+hi.toFixed(1)+' device counts. A tall spike may reflect an eye movement. Compare it with the quality table below.',graph,'The envelope plots the minimum and maximum of 700 consecutive bins across the full session, including the partial final window. Vertical units are raw device counts. This single trace has no model baseline or confidence interval.')+card('Signal quality over time',count+' of '+rows.length+' windows need review. A blink, loose contact or cable movement can cause a spike. Check the flagged times against what happened.',
 table(['Start (s)','Quality','PE','Ties','Valid triples'],rows.map(r=>[r['Start (s)'],r.flag,r.PE===null?'Unavailable':dec(r.PE),pct(r['Tied motifs (%)']/100),r['Valid motifs']])),
 local.n+' samples at '+local.fs+' Hz. Each complete 5 s block uses '+5*local.fs+' samples. Flag if more than half the differences are zero, MAD is zero or a deviation exceeds 8 scaled MADs. No automatic removal. PE counts untied triples at lag 1. These checks cannot identify the cause of a spike.')+
 card('Where the power sits',Math.max(...totals)>0?top+' contributed the most power across complete windows. '+({Delta:'Slow shifts can also come from blinking.',Theta:'Slow rhythms can change while resting.',Alpha:'Try comparing eyes open and closed under matching conditions.',Beta:'A tight jaw can add fast activity.'})[top]:'There is no measurable band power. Check sensor contact.',
 table(['Start (s)',...bands],rows.map(r=>[r['Start (s)'],...r.power.map(v=>v.toPrecision(4))])),
 'Welch spectrum per 5 s window with 4 s Hann segments. Integrated device counts² for 1–4, 4–8, 8–13 and 13–30 Hz. Band widths differ. Descriptive windows from one session have no chance baseline or independent participant error bars.');
}

$('forecast').innerHTML=intro('04','Temporal decoding','Will alpha rise above a reference?')+'<label>Visible channels <select id="mask">'+masks.map(k=>'<option>'+k+'</option>').join('')+'</select></label><div id="future"></div>';
function forecast(){
 const t=report?.temporal[$('mask').value];
 const rows=t?t.points.flatMap((p,i)=>[['Forecast '+(i+1),p],['Observed '+(i+1),t.observed[i]]]):[];
 $('future').innerHTML=card('Next eight seconds',t?'Compare each forecast with how often the event occurred. A forecast of 70% should come true about seven times in ten similar cases.':'Waiting for time-ordered recordings. The target is whether the next window has more relative alpha than the training median. A summary per person cannot answer that question.',
 t?chart(rows,.5,'Mean calibrated forecast and observed frequency')+'<p>Reference '+pct(t.threshold)+' relative alpha. Brier error '+ci(t.brier)+' versus '+dec(t.baseline[0])+' for always guessing 50%. Lower is better.</p>':'<span class="badge">No held-out forecasts yet</span>',
 'A logistic head uses a past 8 s context. Platt scaling uses a separate 24-person calibration set. Plot pairs are the first three eligible blocks per test participant. A dashed 50% line represents a fair guess, even if test prevalence differs. Brier error averages squared probability errors over all retained test pairs, equally weighting people.'+intervalNote);
}
$('mask').onchange=forecast;forecast();
