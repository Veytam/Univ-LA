'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {bind}=require('./commands.cjs'),provider=require('./providers/index.cjs');
function atomic(file,data){fs.writeFileSync(file+'.tmp',JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(file+'.tmp',file);}
class Controller {
 constructor(root,editor){this.dir=path.join(root,'.local');fs.mkdirSync(this.dir,{recursive:true,mode:0o700});this.editor=editor;this.files=[];this.plans=new Map();this.busy=false;this.history=this.load('history.json',[]);this.journal=this.load('operations.json',{});}
 load(name,fallback){try{return JSON.parse(fs.readFileSync(path.join(this.dir,name),'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw Error('Повреждён локальный файл '+name+'. Сохраните его для диагностики; автоматический сброс запрещён.');}}
 persist(){atomic(path.join(this.dir,'operations.json'),this.journal);atomic(path.join(this.dir,'history.json'),this.history);}
 message(role,text){this.history.push({role,text,time:new Date().toISOString()});this.history=this.history.slice(-200);this.persist();}
 addFiles(paths){for(const input of paths){const p=fs.realpathSync(input),s=fs.statSync(p);if(!s.isFile())throw Error('Выберите обычный файл');if(!this.files.some(f=>f.path===p))this.files.push({id:crypto.randomUUID(),name:path.basename(p),path:p,size:s.size});}return this.publicFiles();}
 publicFiles(){return this.files.map(({id,name,size})=>({id,name,size}));}
 pending(){return Object.values(this.journal).filter(x=>['sending','unknown','partial'].includes(x.status));}
 async prepare(prompt,settings,keys){
  if(this.busy)throw Error('Дождитесь завершения текущего запроса');
  if(this.pending().length)throw Error('Есть неподтверждённая операция. Сначала проверьте её статус; повтор заблокирован.');
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>8000)throw Error('Запрос должен содержать 1–8000 символов');
  if(/sk-[a-zA-Z0-9_-]{12,}/.test(prompt)||Object.values(keys).some(k=>k&&prompt.includes(k)))throw Error('Не вводите API-ключи в чат. Используйте настройки.');
  this.busy=true;
  try{
   const context=await this.editor.context();this.message('user',prompt);
   const out=await provider.plan({...settings,key:keys[settings.provider],prompt,history:this.history.slice(0,-1),context,files:this.publicFiles()});
   if(out.kind!=='action'){this.message('assistant',out.message);return out;}
   let bound;try{bound=bind(out.command,context,this.files);}catch(e){this.message('assistant',e.message);return {kind:'clarify',message:e.message};}
   const id=crypto.randomUUID(),plan={id,...bound,context,description:out.message};this.plans.set(id,plan);this.message('assistant','Предложено: '+out.message+'\n'+JSON.stringify(out.command));return {kind:'action',...plan};
  }finally{this.busy=false;}
 }
 async execute(id){
  if(this.busy)throw Error('Дождитесь завершения текущего запроса');
  if(this.journal[id])return this.recover(id);
  if(this.pending().length)throw Error('Сначала проверьте незавершённую операцию');
  const p=this.plans.get(id);if(!p)throw Error('План устарел. Создайте новый запрос');this.busy=true;
  try{
   const current=await this.editor.context();if(JSON.stringify(current)!==JSON.stringify(p.context))throw Error('Состояние проекта изменилось после предпросмотра. Создайте новый план.');
   let file;if(p.command.fileId){file=this.files.find(f=>f.id===p.command.fileId);if(!file)throw Error('Файл больше не прикреплён');try{fs.accessSync(file.path,fs.constants.R_OK);if(!fs.statSync(file.path).isFile())throw Error();}catch{throw Error('Файл недоступен. Изменения не отправлены.');}}
   const record={id,status:'sending',command:p.command,target:p.target,created:new Date().toISOString()};this.journal[id]=record;this.persist();
   let result;try{result=await this.editor.execute({id,command:p.command,target:p.target,path:file?.path});}catch(e){record.status='unknown';record.error=e.message;this.persist();this.message('assistant','Результат неизвестен: '+e.message);return record;}
   return this.finish(record,result);
  }finally{this.busy=false;}
 }
 finish(record,result){record.status=result.status==='completed'&&result.result?.verified?'verified':result.status==='rejected'?'rejected':result.status==='partial'?'partial':'unknown';record.result=result.result;record.error=result.error;this.persist();this.message('assistant',record.status==='verified'?'Подтверждено состоянием After Effects.\n'+JSON.stringify(record.result):'Статус: '+record.status+'. '+(record.error||'Нужна проверка состояния. Повтор не отправлен.'));return record;}
 async recover(id){if(this.busy)throw Error('Дождитесь завершения текущего запроса');const record=this.journal[id];if(!record)throw Error('Операция не найдена');this.busy=true;try{return this.finish(record,await this.editor.status(id));}finally{this.busy=false;}}
}
module.exports={Controller,atomic};
