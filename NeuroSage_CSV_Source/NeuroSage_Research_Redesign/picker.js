function installPicker(){
 $('session').innerHTML=intro('03','Local recording','Your forehead signal')+
 '<article id="drop"><h2>Drop a MindWave CSV here</h2><p>Choose a 512 Hz recording with a raw_eeg column. At least 5 seconds, up to 10 MB. Analysis runs in this browser. Your file stays on this device.</p><div class="row"><label for="csv">Recording</label><input id="csv" type="file" accept=".csv,text/csv"><button id="clear">Clear recording</button></div><p role="status" id="notice"></p></article><div id="analysis"></div>';
 const drop=$('drop'),file=$('csv'),note=$('notice');
 let job=0;
 function display(result){
   local=result;
   $('analysis').innerHTML=local?session():'';
   $('clear').disabled=!local;
   inspect(selected);
 }
 async function read(files){
   const id=++job,f=files[0],n=files.length;
   file.value='';display(null);
   try{
     if(n!==1||!f.name.toLowerCase().endsWith('.csv'))throw Error('Choose one CSV file.');
     if(f.size>10000000)throw Error('File exceeds 10 MB. Choose a shorter clip.');
     note.textContent='Reading recording…';
     const text=await f.text();
     if(id!==job)return;
     display(analyzeCSV(text));
     note.textContent=f.name+' · '+local.n.toLocaleString()+' samples · '+(local.n/512).toFixed(2)+' s · '+local.rows.length+' complete windows';
   }catch(e){if(id===job)note.textContent=e.message;}
 }
 file.onchange=()=>{if(file.files.length)read(file.files);};
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
 drop.ondragleave=()=>drop.classList.remove('over');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');read(e.dataTransfer.files);};
 $('clear').onclick=()=>{job++;file.value='';display(null);note.textContent='Recording cleared.';};
 display(local);
}
installPicker();
