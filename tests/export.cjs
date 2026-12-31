const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const state={adminOK:()=>true,user:{},db:{},collection:(_,g)=>g,doc:()=>null,documentId:()=>1,where:(_,op,value)=>value,query:(...x)=>x,
 getDocsFromServer:async([group,start,end])=>({docs:(group==='followup'?['AA_fu21','AAA_fu1','AA_fu2','AA_fu105','AA_fu10']:['AA_day3']).filter(id=>id>=start&&id<end).map(id=>({id,data:()=>({})}))}),
 napInfo:()=>({total:0,durations:[]}),getDocFromServer:async()=>({data:()=>({momName:'Test'})}),
 alert:m=>state.message=m,downloadCSV:r=>state.rows=r};
vm.runInNewContext(html.slice(html.indexOf('function csvHeader'),html.indexOf('// ADD CLIENT')),state);
(async()=>{
 await state.exportClientCSV('AA','test');
 assert.deepEqual(Array.from(state.rows.slice(2),r=>r[3]),[3,2,10,21,105].map(n=>'اليوم '+n));
 assert.equal(state.rows.at(-1)[2],'متابعة أ15');
 assert(state.rows.every(row=>row.length===state.rows[0].length));
 state.rows=null;state.getDocsFromServer=async()=>{throw Error()};
 await state.exportClientCSV('AA','test');assert(!state.rows&&state.message);
 console.log('Extended CSV passed');
})();
