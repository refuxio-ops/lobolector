const{contextBridge:c,ipcRenderer:i}=require('electron');
c.exposeInMainWorld('desktop',{open:()=>i.invoke('open'),askSave:(n,d)=>i.invoke('ask-save',n,d),save:(f,b)=>i.invoke('save',f,b),ready:()=>i.send('ready'),onFiles:f=>i.on('files',(e,l)=>f(l))});
