'use strict';
const{app,BrowserWindow,ipcMain,dialog,shell,Menu,session}=require('electron'),path=require('path'),fs=require('fs'),AF=require('./autofirma'),IM=require('./impresion');
const page=path.join(__dirname,'index.html'),wins=new Map();
const isDoc=f=>/\.(pdf|png|jpe?g|webp)$/i.test(f);
const fromArgs=(a,cwd)=>a.slice(1).filter(x=>!x.startsWith('-')&&isDoc(x)).map(x=>path.resolve(cwd||process.cwd(),x)).filter(f=>fs.existsSync(f));
const load=async l=>Promise.all(l.map(async f=>({name:path.basename(f),dir:path.dirname(f),bytes:await fs.promises.readFile(f)})));
function win(files=[]){
  const w=new BrowserWindow({width:1320,height:900,minWidth:700,minHeight:480,show:false,backgroundColor:'#111113',icon:path.join(__dirname,'icon.png'),title:'LoboLector',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false}});
  const id=w.webContents.id;wins.set(id,{w,files,allowed:new Set()});w.once('ready-to-show',()=>{w.show();if(!files.length&&wins.size===1)w.maximize()});w.on('closed',()=>{wins.delete(id);IM.drop(id)});
  w.webContents.setWindowOpenHandler(({url})=>{if(/^(https?|mailto):/i.test(url))shell.openExternal(url);return{action:'deny'}});
  w.webContents.on('will-navigate',e=>e.preventDefault());
  w.webContents.on('will-prevent-unload',e=>{const r=dialog.showMessageBoxSync(w,{type:'question',title:'LoboLector',message:'Hay cambios sin guardar.',detail:'Si cierras ahora se perderán.',buttons:['Volver','Cerrar sin guardar'],defaultId:0,cancelId:0});if(r===1)e.preventDefault()});
  w.loadFile(page);return w}
const ctx=e=>{const c=wins.get(e.sender.id);if(!c||e.senderFrame!==e.sender.mainFrame)throw new Error('Origen no permitido');return c};
ipcMain.handle('open',async e=>{const{w}=ctx(e),r=await dialog.showOpenDialog(w,{title:'Abrir',properties:['openFile','multiSelections'],filters:[{name:'PDF e imágenes',extensions:['pdf','png','jpg','jpeg','webp']}]});return r.canceled?[]:load(r.filePaths)});
ipcMain.handle('ask-save',async(e,name,dir)=>{const c=ctx(e),md=/\.md$/i.test(name),r=await dialog.showSaveDialog(c.w,{title:'Guardar',defaultPath:path.join(dir||app.getPath('documents'),path.basename(String(name))),filters:[md?{name:'Texto',extensions:['md']}:{name:'PDF',extensions:['pdf']}]});if(r.canceled)return null;c.allowed.add(r.filePath);return r.filePath});
// Solo se escribe donde el usuario ha elegido; primero a un temporal para no dañar el archivo si algo falla.
const write=async(c,file,bytes)=>{if(!c.allowed.has(file))throw new Error('Ruta no autorizada');const t=file+'.tmp-lobo';try{await fs.promises.writeFile(t,bytes);await fs.promises.rename(t,file)}catch(x){await fs.promises.rm(t,{force:true});throw x}};
ipcMain.handle('save',(e,file,bytes)=>write(ctx(e),file,bytes));
const str=(s,n)=>{if(s!=null&&(typeof s!=='string'||s.length>n))throw new Error('Dato no válido');return s||undefined};
ipcMain.handle('imp-list',e=>{ctx(e);return IM.call('list')});
ipcMain.handle('imp-caps',(e,printer,ticket,delta)=>{ctx(e);return IM.call('caps',{printer:str(printer,500),ticket:str(ticket,2e6),delta:str(delta,2e5)})});
ipcMain.handle('imp-prefs',(e,printer,ticket)=>{const{w}=ctx(e);return IM.call('prefs',{printer:str(printer,500),ticket:str(ticket,2e6),hwnd:String(w.getNativeWindowHandle().readBigInt64LE())})});
ipcMain.handle('imp-page',(e,bytes)=>{ctx(e);return IM.page(e.sender.id,bytes)});
ipcMain.handle('imp-drop',e=>{ctx(e);return IM.drop(e.sender.id)});
ipcMain.handle('imp-print',(e,o)=>{ctx(e);return IM.print(e.sender.id,{printer:str(o.printer,500),ticket:str(o.ticket,2e6),name:str(o.name,300),copies:o.copies,collate:o.collate,duplex:o.duplex,land:o.land})});
ipcMain.handle('cert-ready',async e=>{ctx(e);return!!await AF.buscar()});
ipcMain.handle('cert-web',e=>{ctx(e);return shell.openExternal('https://firmaelectronica.gob.es/ciudadanos/descargas')});
ipcMain.handle('cert-sign',async(e,file,bytes,vis)=>{const c=ctx(e);if(!c.allowed.has(file))throw new Error('Ruta no autorizada');const exe=await AF.buscar();if(!exe)return{error:'No se encuentra Autofirma.'};
  const r=await AF.firmar(exe,Buffer.from(bytes),vis);if(!r.bytes)return{cancelled:r.cancelled,error:r.error};await write(c,file,r.bytes);win([file]);return{ok:true}});
ipcMain.on('ready',async e=>{const c=ctx(e);if(c.files.length){const f=c.files;c.files=[];e.sender.send('files',await load(f))}});
if(!app.requestSingleInstanceLock())app.quit();else{
  app.on('second-instance',(e,argv,cwd)=>{const f=fromArgs(argv,cwd);win(f)});
  app.whenReady().then(()=>{Menu.setApplicationMenu(null);app.setAppUserModelId('com.herdeirosdalua.lobolector');
    // Sin conexión: se bloquea cualquier petición a internet.
    session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(d,cb)=>cb({cancel:true}));
    session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(p==='clipboard-sanitized-write'));
    win(fromArgs(process.argv))});
  app.on('window-all-closed',()=>{IM.stop();app.quit()})}
