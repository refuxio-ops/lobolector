'use strict';
// Firma con certificado mediante Autofirma (la app oficial). LoboLector nunca ve el certificado ni su contraseña.
const{execFile}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const reg=k=>new Promise(r=>execFile(path.join(process.env.SystemRoot||'C:\\Windows','System32','reg.exe'),['query',k,'/ve'],{windowsHide:true},(e,o)=>r(e?'':String(o))));
async function buscar(){
  if(process.platform!=='win32')return null;
  const dirs=[process.env.ProgramW6432,process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean).flatMap(d=>[path.join(d,'Autofirma','Autofirma'),path.join(d,'Autofirma')]);
  const m=/([A-Z]:\\[^"\r\n]*?)\\autofirma\.exe/i.exec(await reg('HKCR\\afirma\\shell\\open\\command'));if(m)dirs.unshift(m[1]);
  for(const d of dirs){const f=path.join(d,'AutofirmaCommandLine.exe');if(fs.existsSync(f))return f}
  return null}
// vis: {page, rect:[x0,y0,x1,y1]} en puntos sobre la página tal como se ve, con origen abajo a la izquierda. Sin vis, firma invisible.
function config(vis){const c=[];if(vis){const[a,b,x,y]=vis.rect.map(n=>Math.round(Number(n))),p=Math.trunc(Number(vis.page));if(![a,b,x,y,p].every(Number.isFinite)||p<1)throw new Error('Posición de firma no válida');
    c.push('signaturePage='+p,'signaturePositionOnPageLowerLeftX='+a,'signaturePositionOnPageLowerLeftY='+b,'signaturePositionOnPageUpperRightX='+x,'signaturePositionOnPageUpperRightY='+y,'layer2Text=Firmado por $$SUBJECTCN$$ - $$SIGNDATE=dd/MM/yyyy$$','layer2FontSize='+(y-b<34?6:8),'obfuscateCertText=true')}
  else c.push('allowSigningCertifiedPdfs=false');
  return c.join('\\n')}
async function firmar(exe,bytes,vis,cert=['-certgui','-store','auto']){
  const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'lobo-')),i=path.join(dir,'entrada.pdf'),o=path.join(dir,'firmado.pdf');
  try{await fs.promises.writeFile(i,bytes);
    const args=['sign','-i',i,'-o',o,'-format','pades',...cert,'-config',config(vis)];
    const{code,out}=await new Promise(r=>execFile(exe,args,{cwd:path.dirname(exe),windowsHide:true,encoding:'latin1',maxBuffer:1<<24},(e,a,b)=>r({code:e?e.code??1:0,out:(a+'\n'+b).trim()})));
    const res=fs.existsSync(o)?await fs.promises.readFile(o):null;
    if(code===0&&res&&res.includes('/ByteRange')&&res.length>bytes.length)return{bytes:res};
    if(/cancel/i.test(out))return{cancelled:true};
    return{error:out.split(/\r?\n/).filter(l=>l.trim()&&!/^(INFO|INFORMACI|WARNING|ADVERTENCIA|\s*at )/i.test(l)&&!/es\.gob\./.test(l)).slice(-3).join(' ').slice(0,400)||'Autofirma no ha devuelto el PDF firmado (código '+code+').',raw:out}
  }finally{await fs.promises.rm(dir,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}}
module.exports={buscar,firmar,config};
