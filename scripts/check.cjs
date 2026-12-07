const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
function walk(dir){for(const n of fs.readdirSync(dir)){const f=path.join(dir,n);if(fs.statSync(f).isDirectory())walk(f);else if(/\.(cjs|js)$/.test(n))execFileSync(process.execPath,['--check',f]);}}
walk('src');walk('tests');walk('scripts');new vm.Script(fs.readFileSync('src/editor/host.jsx','utf8').replace(/__REQUEST__|__OUTPUT__/g,t=>t==='__REQUEST__'?'{}':'"output"'));console.log('JavaScript and host syntax OK');
