/* Trusted host code. Only validated data is substituted; no model code is evaluated. */
(function (req, output) {
 function json(v) {
  if(v===null||v===undefined)return 'null';
  if(typeof v==='string')return '"'+v.replace(/[\\"\u0000-\u001f\u2028\u2029]/g,function(c){var e={'"':'\\"','\\':'\\\\','\n':'\\n','\r':'\\r','\t':'\\t'};return e[c]||'\\u'+('0000'+c.charCodeAt(0).toString(16)).slice(-4);})+'"';
  if(typeof v==='number')return isFinite(v)?String(v):'null';
  if(typeof v==='boolean')return String(v);
  var a=[],k;if(v instanceof Array){for(k=0;k<v.length;k++)a.push(json(v[k]));return '['+a.join(',')+']';}
  for(k in v)if(v.hasOwnProperty(k))a.push(json(k)+':'+json(v[k]));return '{'+a.join(',')+'}';
 }
 function write(v){var f=new File(output);f.encoding='UTF-8';if(!f.open('w'))throw Error('Cannot write bridge response');f.write(json(v));f.close();}
 // Prove the reply channel is writable before any mutation.
 write({transport:'ready'});
 if(!$.global.__aeLocalV1)$.global.__aeLocalV1={session:String(new Date().getTime())+'-'+Math.random(),ledger:{},project:null,projectToken:''};
 var state=$.global.__aeLocalV1;
 if(state.project!==app.project){state.project=app.project;state.projectToken=String(new Date().getTime())+'-'+Math.random();}
 var props={position:'ADBE Position',anchorPoint:'ADBE Anchor Point',scale:'ADBE Scale',rotation:'ADBE Rotate Z',opacity:'ADBE Opacity'};
 function active(){return app.project&&app.project.activeItem instanceof CompItem?app.project.activeItem:null;}
 function property(l,key){var p=l.property('ADBE Transform Group').property(props[key]);if(!p)throw Error('Свойство недоступно');return p;}
 function propInfo(p){var keys=[];for(var i=1;i<=p.numKeys;i++)keys.push({time:p.keyTime(i),value:p.keyValue(i)});return {value:p.value,keys:keys,expression:!!p.expressionEnabled,separated:!!p.dimensionsSeparated};}
 function layerInfo(l){var out={id:l.id,name:l.name,inPoint:l.inPoint,outPoint:l.outPoint,threeD:l.threeDLayer,locked:l.locked,properties:{}};for(var k in props)if(props.hasOwnProperty(k)){try{out.properties[k]=propInfo(property(l,k));}catch(e){}}
  try {out.text=l.property('ADBE Text Properties').property('ADBE Text Document').value.text;}catch(e){}return out;}
 function context(){var c=active(),cs=[];for(var i=1;i<=app.project.numItems;i++){var x=app.project.item(i);if(x instanceof CompItem)cs.push({id:x.id,name:x.name});}var a=null;if(c){var sel=[];for(i=0;i<c.selectedLayers.length;i++)sel.push(layerInfo(c.selectedLayers[i]));a={id:c.id,name:c.name,width:c.width,height:c.height,duration:c.duration,fps:c.frameRate,selected:sel};}return {itemCount:app.project.numItems,saved:!!app.project.file,version:app.version,session:state.session,project:state.projectToken,compositions:cs,active:a};}
 function findItem(id){for(var i=1;i<=app.project.numItems;i++)if(app.project.item(i).id===id)return app.project.item(i);return null;}
 function findLayer(c,id){for(var i=1;i<=c.numLayers;i++)if(c.layer(i).id===id)return c.layer(i);return null;}
 function same(a,b){return json(a)===json(b);}
 function ensure(ok,msg){if(!ok)throw Error(msg);}
 function verify(record){var c=record.compId?findItem(record.compId):null,l=c&&record.layerId?findLayer(c,record.layerId):null,cmd=record.command,checks=[],observed={};
  function ck(label,ok){checks.push({check:label,ok:!!ok});}
  if(cmd.type==='createComposition'||cmd.type==='importComposition'){ck('composition exists',c instanceof CompItem);if(c){observed.composition={id:c.id,width:c.width,height:c.height,duration:c.duration,fps:c.frameRate};ck('composition parameters',c.width===cmd.width&&c.height===cmd.height&&Math.abs(c.duration-cmd.duration)<0.0001&&Math.abs(c.frameRate-cmd.fps)<0.0001);}}
  if(cmd.type!=='createComposition'){ck('layer exists',!!l);if(l){observed.layer=layerInfo(l);
   if(cmd.type==='importComposition'||cmd.type==='importFile'){ck('import source',l.source&&l.source.file&&l.source.file.fsName===new File(record.path).fsName);ck('center position',same(property(l,'position').value,[c.width/2,c.height/2]));}
   if(cmd.type==='addText'||cmd.type==='updateText')ck('text',observed.layer.text===cmd.text);
   if(cmd.type==='transform')ck('value',same(property(l,cmd.property).value,cmd.value));
   if(cmd.type==='keyframes'||cmd.type==='addText'&&cmd.fadeSeconds){var p=property(l,cmd.type==='addText'?'opacity':cmd.property),times=record.times,values=record.values;for(var j=0;j<2;j++){var idx=p.nearestKeyIndex(times[j]);ck('key '+j,Math.abs(p.keyTime(idx)-times[j])<0.0001&&same(p.keyValue(idx),values[j]));}}
  }}
  var ok=true;for(var n=0;n<checks.length;n++)if(!checks[n].ok)ok=false;return {verified:ok,checks:checks,observed:observed};
 }
 try {
  if(req.op==='context'){write({ok:true,context:context()});return;}
  if(req.op==='status'){var old=state.ledger[req.id];if(!old){write({ok:true,status:'unknown'});return;}var check=null;if(old.state==='completed')check=verify(old);write({ok:true,status:old.state,result:check,error:old.error||null});return;}
  ensure(req.op==='execute','Неизвестная операция');
  if(state.ledger[req.id]){var previous=state.ledger[req.id];write({ok:true,status:previous.state,result:previous.state==='completed'?verify(previous):null,error:previous.error||null});return;}
  var cmd=req.command,t=req.target,c=active(),l=null,p=null,offset=0;
  ensure(t.session===state.session&&t.project===state.projectToken,'Проект или сеанс изменился. Получите новый план.');
  if(t.compId){ensure(c&&c.id===t.compId,'Активная композиция изменилась. Получите новый план.');}
  if(t.layerId){ensure(c.selectedLayers.length===1&&c.selectedLayers[0].id===t.layerId,'Выделение изменилось. Получите новый план.');l=c.selectedLayers[0];ensure(!l.locked,'Слой заблокирован');}
  if(cmd.type==='updateText'){ensure(l.property('ADBE Text Properties'),'Выберите текстовый слой');p=l.property('ADBE Text Properties').property('ADBE Text Document');ensure(p.numKeys===0&&!p.expressionEnabled,'Текст с ключами или выражением не поддержан');}
  if(cmd.type==='transform'||cmd.type==='keyframes'){p=property(l,cmd.property);ensure(!p.expressionEnabled&&!p.dimensionsSeparated,'Выражения и разделённые координаты не поддержаны');if(cmd.value instanceof Array||cmd.from instanceof Array)ensure(p.value.length===(cmd.value||cmd.from).length,'Размерность слоя изменилась');if(cmd.type==='transform')ensure(p.numKeys===0,'Свойство уже анимировано. Используйте команду ключевых кадров.');else {ensure(p.canVaryOverTime,'Свойство нельзя анимировать');offset=cmd.relativeTo==='layer'?l.inPoint:0;ensure(offset+cmd.start>=0&&offset+cmd.end<=c.duration&&offset+cmd.end<=l.outPoint,'Ключи выходят за пределы слоя или композиции');}}
  if(cmd.fadeSeconds)ensure(cmd.fadeSeconds<=c.duration,'Появление выходит за длительность композиции');
  if(req.path)ensure(new File(req.path).exists,'Файл недоступен');
  var record={command:cmd,path:req.path,state:'started',compId:c?c.id:null,layerId:l?l.id:null};state.ledger[req.id]=record;
  app.beginUndoGroup('AI Widget '+req.id.substr(0,8));
  try {
   if(cmd.type==='createComposition'||cmd.type==='importComposition'){c=app.project.items.addComp(cmd.name,cmd.width,cmd.height,1,cmd.duration,cmd.fps);record.compId=c.id;c.openInViewer();}
   if(cmd.type==='importComposition'||cmd.type==='importFile'){var item=app.project.importFile(new ImportOptions(new File(req.path)));record.importId=item.id;l=c.layers.add(item);record.layerId=l.id;property(l,'position').setValue([c.width/2,c.height/2]);}
   if(cmd.type==='addText'){l=c.layers.addText(cmd.text);record.layerId=l.id;if(cmd.fadeSeconds){p=property(l,'opacity');record.times=[0,cmd.fadeSeconds];record.values=[0,100];p.setValueAtTime(0,0);p.setValueAtTime(cmd.fadeSeconds,100);}}
   if(cmd.type==='updateText'){var doc=p.value;doc.text=cmd.text;p.setValue(doc);}
   if(cmd.type==='transform')p.setValue(cmd.value);
   if(cmd.type==='keyframes'){record.times=[offset+cmd.start,offset+cmd.end];record.values=[cmd.from,cmd.to];for(var k=0;k<2;k++)p.setValueAtTime(record.times[k],record.values[k]);}
   if(record.times){for(var j=0;j<2;j++){var ki=p.nearestKeyIndex(record.times[j]);p.setInterpolationTypeAtKey(ki,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.LINEAR);}}
   var result=verify(record);record.state=result.verified?'completed':'partial';record.error=result.verified?null:'Проверка состояния не совпала с планом';write({ok:true,status:record.state,result:result,error:record.error});
  }catch(e){record.state='partial';record.error=String(e);write({ok:false,status:'partial',error:String(e),record:{compId:record.compId,layerId:record.layerId,importId:record.importId}});}finally{app.endUndoGroup();}
 }catch(e){write({ok:false,status:'rejected',error:String(e)});}
})(__REQUEST__, __OUTPUT__);
