// Exercise real Three.js geometry without a GPU. No rendered pixels tested.
const fs=require('fs'), vm=require('vm'), assert=require('assert');
const T=require('./three.js');
class Element{
 constructor(){this.dataset={};this.style={};this.clientWidth=650;this.clientHeight=490;this.children=[];}
 setAttribute(k,v){this[k]=v;}
 append(b){this.children.push(b);}
 replaceChildren(){}
 addEventListener(){}
}
const els={};
const getElementById=id=>els[id]??=new Element();
const document={getElementById,createElement:()=>new Element(),querySelector:()=>new Element(),querySelectorAll:s=>s==='[data-site]'?els.electrodes.children:[]};
let draws=0;
T.WebGLRenderer=class{
 domElement=new Element();
 setPixelRatio(){}
 setSize(){}
 render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld();draws++;}
};
const ctx={document,window:{THREE:T},THREE:T,devicePixelRatio:1,ResizeObserver:class{observe(){}},console};
getElementById('mask').value='1';
const read=p=>fs.readFileSync(p,'utf8');
vm.createContext(ctx);
vm.runInContext('const DATA={pilot:'+read('pilot.json')+'};const surface='+read('cortex.json')+';'+read('dashboard.js')+'\n'+read('brain.js'),ctx);
assert.equal(els.electrodes.children.length,19);
els.electrodes.children.at(-1).onclick();
assert(els.inspect.innerHTML.includes('O2'));
els.plus.onclick();els.home.onclick();
assert(draws>=5);
assert(els.pilot.innerHTML.includes('59.5%'));
assert(els.future.innerHTML.includes('No held-out'));
vm.runInContext("DATA.evaluation=null; navigate('pilot')",ctx);
console.log('Atlas geometry, controls, pilot and empty states passed.');
