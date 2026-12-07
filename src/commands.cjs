'use strict';
const shapes = {
 importComposition: {fileId:'s',name:'s',width:'n',height:'n',duration:'n',fps:'n'},
 createComposition: {name:'s',width:'n',height:'n',duration:'n',fps:'n'},
 importFile: {fileId:'s'},
 addText: {text:'s',fadeSeconds:'n?'},
 updateText: {text:'s'},
 transform: {property:'s',value:'v'},
 keyframes: {property:'s',from:'v',to:'v',start:'n',end:'n',relativeTo:'s'}
};
function validate(c) {
 if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.hasOwn(shapes,c.type)) throw Error('Неподдерживаемая команда');
 const shape=shapes[c.type];
 for(const k of Object.keys(c)) if(k!=='type' && !Object.hasOwn(shape,k)) throw Error('Неизвестный параметр: '+k);
 for(const [k,t] of Object.entries(shape)) {
  if(c[k]===undefined && t.endsWith('?')) continue;
  const v=c[k];
  if(t[0]==='s' && (typeof v!=='string'||!v.trim()||v.length>4000)) throw Error('Нужен текст: '+k);
  if(t[0]==='n' && (typeof v!=='number'||!Number.isFinite(v))) throw Error('Нужно число: '+k);
  if(t==='v' && !(typeof v==='number' && Number.isFinite(v) || Array.isArray(v)&&[2,3].includes(v.length)&&v.every(n=>typeof n==='number'&&Number.isFinite(n)))) throw Error('Неверное значение: '+k);
 }
 if(c.width!==undefined && (!Number.isInteger(c.width)||!Number.isInteger(c.height)||c.width<4||c.width>30000||c.height<4||c.height>30000||c.duration<=0||c.duration>10800||c.fps<1||c.fps>120)) throw Error('Размеры 4–30000, длительность 0–10800 с, частота 1–120');
 if(c.fadeSeconds!==undefined && (c.fadeSeconds<=0||c.fadeSeconds>10800)) throw Error('Неверная длительность появления');
 if(c.property!==undefined) {
  if(!['position','anchorPoint','scale','rotation','opacity'].includes(c.property)) throw Error('Свойство не поддерживается');
  for(const v of c.type==='transform'?[c.value]:[c.from,c.to]) {
   const vector=['position','anchorPoint','scale'].includes(c.property);
   if(vector!==Array.isArray(v)) throw Error('Неверная размерность свойства');
   if((Array.isArray(v)?v:[v]).some(x=>Math.abs(x)>100000)) throw Error('Значение вне диапазона');
   if(c.property==='opacity'&&(v<0||v>100)) throw Error('Непрозрачность 0–100');
  }
 }
 if(c.type==='keyframes' && (!['composition','layer'].includes(c.relativeTo)||c.start<0||c.end<=c.start||c.end>10800||Array.isArray(c.from)&&c.from.length!==c.to.length)) throw Error('Неверные времена или размерность ключей');
 return structuredClone(c);
}
function bind(command,context,files) {
 const c=validate(command), target={session:context.session,project:context.project};
 if(c.fileId && !files.some(f=>f.id===c.fileId)) throw Error('Добавьте нужный файл в виджет');
 if(!['createComposition','importComposition'].includes(c.type)) {
  if(!context.active) throw Error('Выберите активную композицию в After Effects и повторите запрос.');
  target.compId=context.active.id;
 }
 if(['updateText','transform','keyframes'].includes(c.type)) {
  if(context.active.selected.length!==1) throw Error('Выделите ровно один слой в After Effects и повторите запрос.');
  target.layerId=context.active.selected[0].id;
 }
 return {command:c,target};
}
module.exports={validate,bind,shapes};
