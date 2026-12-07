'use strict';
const {app,BrowserWindow,ipcMain,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),local=path.join(root,'.local');fs.mkdirSync(local,{recursive:true,mode:0o700});
app.setPath('userData',path.join(local,'electron'));app.setPath('sessionData',path.join(local,'session'));app.setPath('logs',path.join(local,'logs'));app.commandLine.appendSwitch('disk-cache-dir',path.join(local,'cache'));app.commandLine.appendSwitch('disable-crash-reporter');
const {AfterEffects}=require('./editor/after-effects.cjs'),{Controller,atomic}=require('./controller.cjs'),vault=require('./vault.cjs');
let win,controller,keys={},settings;const vaultFile=path.join(local,'keys.enc');
if(!app.requestSingleInstanceLock())app.quit();
function handle(name,fn){ipcMain.handle(name,async(event,...args)=>{if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error('Unauthorized');try{return {ok:true,data:await fn(...args)};}catch(e){return {ok:false,error:e.message};}});}
app.whenReady().then(async()=>{
 controller=new Controller(root,new AfterEffects(root));settings=controller.load('settings.json',{provider:'openai',model:'gpt-4o-mini',alwaysOnTop:true});
 win=new BrowserWindow({width:460,height:820,minWidth:380,minHeight:560,alwaysOnTop:settings.alwaysOnTop,backgroundColor:'#12141b',title:'AE · Local Assistant',webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.session.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
 handle('init',()=>({settings,history:controller.history,files:controller.publicFiles(),pending:controller.pending(),hasVault:fs.existsSync(vaultFile),keyProviders:Object.keys(keys)}));
 handle('context',()=>controller.editor.context());
 handle('files:pick',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections']});return r.canceled?controller.publicFiles():controller.addFiles(r.filePaths);});
 handle('files:add',paths=>{if(!Array.isArray(paths)||paths.length>30||!paths.every(p=>typeof p==='string'))throw Error('Неверные файлы');return controller.addFiles(paths);});
 handle('files:remove',id=>{controller.files=controller.files.filter(f=>f.id!==id);return controller.publicFiles();});
 handle('settings',input=>{if(!['openai','deepseek'].includes(input.provider)||typeof input.model!=='string'||!input.model.trim())throw Error('Проверьте провайдера и модель');settings={provider:input.provider,model:input.model.slice(0,100),alwaysOnTop:!!input.alwaysOnTop};atomic(path.join(local,'settings.json'),settings);win.setAlwaysOnTop(settings.alwaysOnTop);return settings;});
 handle('keys:save',({provider,key,password,persist})=>{if(!['openai','deepseek'].includes(provider)||typeof key!=='string'||!key.trim()||key.length>1000)throw Error('Введите ключ');if(persist&&fs.existsSync(vaultFile))keys={...vault.read(vaultFile,password),...keys};const next={...keys,[provider]:key.trim()};if(persist)vault.save(vaultFile,next,password);keys=next;return Object.keys(keys);});
 handle('keys:unlock',password=>{keys=vault.read(vaultFile,password);return Object.keys(keys);});
 handle('keys:lock',()=>{keys={};return true;});
 handle('plan',prompt=>controller.prepare(prompt,settings,keys));handle('execute',id=>controller.execute(id));handle('recover',id=>controller.recover(id));
 await win.loadFile(path.join(__dirname,'ui/index.html'));
 if(process.argv.includes('--smoke-test')){try{await new Promise(r=>setTimeout(r,600));const result=await win.webContents.executeJavaScript(`({title:document.title,buttons:document.querySelectorAll('button').length,ready:document.querySelector('#provider').value,bridge:typeof window.ae.plan,node:typeof require})`);fs.writeFileSync(path.join(local,'ui-smoke.json'),JSON.stringify(result,null,2));const image=await win.webContents.capturePage();fs.writeFileSync(path.join(local,'ui-smoke.png'),image.toPNG());app.exit(result.ready==='openai'&&result.node==='undefined'?0:1);}catch(e){console.error('UI smoke:', e.message);app.exit(1);}}
});
app.on('window-all-closed',()=>app.quit());app.on('second-instance',()=>{if(win){win.show();win.focus();}});
