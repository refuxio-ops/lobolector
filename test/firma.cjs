// Prueba real con Autofirma instalada (Windows). Uso: node test/firma.cjs prueba.pdf cert.p12 clave alias carpeta
const AF=require('../desktop/autofirma'),fs=require('fs'),path=require('path');
(async()=>{const[pdf,p12,pw,alias,out]=process.argv.slice(2),exe=await AF.buscar();console.log('Autofirma:',exe);if(!exe)process.exit(1);
  const cert=['-store','pkcs12:'+p12,'-password',pw,'-alias',alias],b=fs.readFileSync(pdf);fs.mkdirSync(out,{recursive:true});let bad=0;
  const run=async(n,bytes,vis,c=cert)=>{const r=await AF.firmar(exe,bytes,vis,c);console.log(n,r.bytes?'firmado '+r.bytes.length:JSON.stringify(r).slice(0,1500));if(r.bytes)fs.writeFileSync(path.join(out,n+'.pdf'),r.bytes);return r};
  const v=await run('visible',b,{page:1,rect:[300,60,500,120]});if(!v.bytes)bad++;
  if(!(await run('invisible',b,null)).bytes)bad++;
  if(!(await run('girada',b,{page:3,rect:[100,60,300,120]})).bytes)bad++;
  if(v.bytes&&!(await run('segunda',v.bytes,{page:1,rect:[60,60,260,120]})).bytes)bad++;
  if((await run('clave-mala',b,null,['-store','pkcs12:'+p12,'-password','mala','-alias',alias])).bytes)bad++;
  process.exit(bad?1:0)})();
