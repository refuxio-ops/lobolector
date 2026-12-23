const{contextBridge:c,ipcRenderer:i}=require('electron');
c.exposeInMainWorld('desktop',{open:()=>i.invoke('open'),askSave:(n,d)=>i.invoke('ask-save',n,d),save:(f,b)=>i.invoke('save',f,b),certReady:()=>i.invoke('cert-ready'),certWeb:()=>i.invoke('cert-web'),certSign:(f,b,v)=>i.invoke('cert-sign',f,b,v),ready:()=>i.send('ready'),onFiles:f=>i.on('files',(e,l)=>f(l))});
