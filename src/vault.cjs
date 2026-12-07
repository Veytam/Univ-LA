'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
function save(file,keys,password) {
 if(typeof password!=='string'||password.length<12) throw Error('Пароль хранилища: минимум 12 символов');
 const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12),key=crypto.scryptSync(password,salt,32),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
 const data=Buffer.concat([cipher.update(JSON.stringify(keys),'utf8'),cipher.final()]); key.fill(0);
 const body=JSON.stringify({v:1,salt:salt.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')});
 fs.writeFileSync(file+'.tmp',body,{mode:0o600});fs.renameSync(file+'.tmp',file);
}
function read(file,password) {
 try {const x=JSON.parse(fs.readFileSync(file)),key=crypto.scryptSync(password,Buffer.from(x.salt,'base64'),32),d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(x.iv,'base64'));d.setAuthTag(Buffer.from(x.tag,'base64')); const out=JSON.parse(Buffer.concat([d.update(Buffer.from(x.data,'base64')),d.final()]).toString());key.fill(0);return out;} catch {throw Error('Не удалось открыть хранилище: проверьте пароль');}
}
module.exports={save,read};
