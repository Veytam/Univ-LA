// Explicitly run only against a new empty unsaved project opened by the user.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {AfterEffects}=require('../src/editor/after-effects.cjs'),{bind}=require('../src/commands.cjs');
(async()=>{
 const root=path.resolve(__dirname,'..'),ae=new AfterEffects(root),report={date:new Date().toISOString(),realAfterEffects:true,checks:[]};
 const out=path.join(root,'.local','ae-integration-report.json');
 try{
  let ctx=await ae.context();report.version=ctx.version;
  assert.equal(ctx.itemCount,0,'Откройте новый ПУСТОЙ несохранённый тестовый проект. Текущий проект не менялся.');assert.equal(ctx.saved,false,'Тест не запускается в сохранённом проекте.');
  const fixture=path.join(root,'.local','test-image.png');fs.writeFileSync(fixture,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR4nGPoSXlGU8QwasGoBaMWjFowasGoBaMWjFowasGoBaMWDBULAL/6WGo8nA7WAAAAAElFTkSuQmCC','base64'));
  const files=[{id:'fixture',path:fixture}];
  async function execute(command){ctx=await ae.context();const p=bind(command,ctx,files),id=crypto.randomUUID();const result=await ae.execute({id,...p,path:command.fileId?fixture:undefined});report.checks.push({command,result});fs.writeFileSync(out,JSON.stringify(report,null,2));assert.equal(result.status,'completed');assert.equal(result.result.verified,true);const readback=await ae.status(id);assert.equal(readback.result.verified,true);return result;}
  await execute({type:'importComposition',fileId:'fixture',name:'AI Widget — TEST ONLY',width:1920,height:1080,duration:10,fps:30});
  const text=await execute({type:'addText',text:'Привет',fadeSeconds:1});
  // Test-only trusted setup. Never available to model or UI. Only touches the new test comp.
  const select=new AfterEffects(root),compId=text.result.observed.layer.id;
  select.host=select.host.replace("write({transport:'ready'});","write({transport:'ready'}); var tc=app.project.activeItem; if(!(tc instanceof CompItem)||tc.name!=='AI Widget — TEST ONLY')throw Error('Test project changed'); for(var ti=1;ti<=tc.numLayers;ti++)tc.layer(ti).selected=(tc.layer(ti).id==="+compId+");");
  await select.context();
  await execute({type:'keyframes',property:'scale',from:[100,100],to:[120,120],start:0,end:2,relativeTo:'layer'});
  report.passed=true;fs.writeFileSync(out,JSON.stringify(report,null,2));console.log('PASS: three real AE scenarios, independent readback. Report: '+out);
 }catch(e){report.passed=false;report.error=e.message;fs.writeFileSync(out,JSON.stringify(report,null,2));console.error(e.message);process.exitCode=1;}
})();
