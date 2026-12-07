'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util'),crypto=require('node:crypto');
const exec=promisify(execFile);
function literal(x){return JSON.stringify(x).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
class AfterEffects {
 constructor(root){this.root=root;this.dir=path.join(root,'.local','bridge');fs.mkdirSync(this.dir,{recursive:true,mode:0o700});this.host=fs.readFileSync(path.join(root,'src/editor/host.jsx'),'utf8');this.busy=false;}
 discover(){const dirs=fs.readdirSync('/Applications').filter(n=>/^Adobe After Effects \d{4}$/.test(n)).sort().reverse();for(const name of dirs){const app=path.join('/Applications',name,name+'.app');if(fs.existsSync(app))return app;}throw Error('After Effects не установлен в /Applications');}
 async call(request){
  if(this.busy)throw Error('After Effects занят предыдущим запросом');this.busy=true;
  try {
   const app=this.discover();const {stdout:running}=await exec('/bin/ps',['-axo','comm']);if(!running.includes(app+'/Contents/MacOS/'))throw Error('After Effects не запущен. Откройте редактор.');
   const id=crypto.randomUUID(),output=path.join(this.dir,id+'.json'),script=path.join(this.dir,id+'.jsx');
   fs.writeFileSync(script,this.host.replace(/__REQUEST__|__OUTPUT__/g,token=>literal(token==='__REQUEST__'?request:output)),{mode:0o600});
   const apple='on run argv\n set js to read (POSIX file (item 1 of argv)) as «class utf8»\n tell application '+literal(app)+'\n DoScript js\n end tell\nend run';
   try {await exec('/usr/bin/osascript',['-e',apple,script],{timeout:20000,maxBuffer:1024*1024});}catch(e){if(String(e.stderr).includes('-1743'))throw Error('Нет разрешения macOS Automation на управление After Effects. Разрешите его в System Settings → Privacy & Security → Automation.');throw Error('After Effects не подтвердил ответ (ошибка или таймаут). Не повторяйте действие; проверьте статус.');}
   try{const result=JSON.parse(fs.readFileSync(output,'utf8').replace(/^\uFEFF/,''));if(result.transport)throw Error();return result;}catch{throw Error('Нет полного ответа AE. Проверьте Settings → Scripting & Expressions → Allow Scripts to Write Files and Access Network. Действие не повторяется.');}
   finally {for(const f of [script,output]){try{fs.unlinkSync(f);}catch{}}}
  }finally{this.busy=false;}
 }
 async context(){const r=await this.call({op:'context'});if(!r.ok)throw Error(r.error);return r.context;}
 execute(data){return this.call({op:'execute',...data});}
 status(id){return this.call({op:'status',id});}
}
module.exports={AfterEffects,literal};
