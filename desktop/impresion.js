'use strict';
// Habla con impresion.ps1, que consulta y usa las impresoras de Windows. Se mantiene abierto un rato para responder rápido.
const{spawn}=require('child_process'),path=require('path'),fs=require('fs'),os=require('os');
const ps1=path.join(__dirname,'impresion.ps1').replace('app.asar'+path.sep,'app.asar.unpacked'+path.sep);
let p=null,buf='',err='',n=0,idle=null;const wait=new Map();
function start(){if(p)return p;buf='';err='';
  const me=p=spawn(path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-STA','-ExecutionPolicy','Bypass','-File',ps1],{windowsHide:true});
  const end=m=>{if(p!==me)return;p=null;for(const w of wait.values())w.reject(new Error(m));wait.clear()};
  me.stdout.on('data',d=>{buf+=d.toString('latin1');let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l.startsWith('R:'))continue;const o=JSON.parse(Buffer.from(l.slice(2),'base64').toString('utf8')),w=wait.get(o.id);if(!w)continue;wait.delete(o.id);o.error?w.reject(new Error(o.error)):w.resolve(o)}});
  me.stderr.on('data',d=>err=(err+d).slice(-2000));me.stdin.on('error',()=>{});me.on('error',e=>end(e.message));me.on('exit',()=>end('El servicio de impresión se ha cerrado. '+err.trim().split('\n')[0]));return me}
function call(cmd,o={}){clearTimeout(idle);const id=++n,c=start();return new Promise((resolve,reject)=>{wait.set(id,{resolve,reject});c.stdin.write(Buffer.from(JSON.stringify({...o,cmd,id})).toString('base64')+'\n')}).finally(()=>{clearTimeout(idle);if(!wait.size){idle=setTimeout(stop,180000);idle.unref?.()}})}
function stop(){if(p&&!wait.size)p.stdin.end()}
const jobs=new Map();
async function page(job,bytes){let j=jobs.get(job);if(!j)jobs.set(job,j={dir:await fs.promises.mkdtemp(path.join(os.tmpdir(),'lobo-imp-')),files:[]});const f=path.join(j.dir,j.files.length+'.png');j.files.push(f);await fs.promises.writeFile(f,bytes)}
async function drop(job){const j=jobs.get(job);jobs.delete(job);if(j)await fs.promises.rm(j.dir,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
async function print(job,o){const j=jobs.get(job);if(!j)throw new Error('No hay hojas que imprimir');try{return await call('print',{printer:o.printer,ticket:o.ticket,name:o.name,copies:Math.min(999,Math.max(1,Math.trunc(o.copies)||1)),collate:!!o.collate,duplex:!!o.duplex,file:o.file,pages:j.files.map((file,i)=>({file,land:!!o.land[i]}))})}finally{await drop(job)}}
module.exports={call,page,print,drop,stop};
