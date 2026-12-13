const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/store.cjs');
const {ClientMod,FEATURES,validConfig}=require('../electron/client-mod.cjs');

async function setup(context,{bundle=true}={}){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'carrot-client-mod-'));
 context.after(()=>fs.rm(root,{recursive:true,force:true,maxRetries:5}));
 const store=await new Store(path.join(root,'data')).init(),bundleDir=path.join(root,'bundle');
 await fs.mkdir(bundleDir,{recursive:true});
 if(bundle){await fs.writeFile(path.join(bundleDir,'carrotclient-mod-1.0.0-mc1.21.1.jar'),'jar');await fs.writeFile(path.join(bundleDir,'mod-info.json'),JSON.stringify({version:'1.0.0',minecraft:'1.21.1',loader:'fabric',file:'carrotclient-mod-1.0.0-mc1.21.1.jar'}));}
 const planned=[];
 const content={guard(){},async mods(id){const dir=path.join(store.directory(id),'mods');try{return (await fs.readdir(dir)).filter(n=>n==='fabric-api.jar').map(()=>({modId:'fabric-api',enabled:true}));}catch{return [];}},async plan(id,project){planned.push(project);return {key:'k'};},async installPlan(){await fs.writeFile(path.join(store.directory(store.data.instances[0].id),'mods','fabric-api.jar'),'api');}};
 return {store,mod:new ClientMod({store,content,bundleDirs:[path.join(root,'missing'),bundleDir]}),planned};
}

test('installs the bundled jar, writes only known settings and adds Fabric API once',async context=>{
 const {store,mod,planned}=await setup(context);
 const fabric=await store.create({name:'PvP',version:'1.21.1',loader:'fabric'}),forge=await store.create({name:'Forge',version:'1.21.1',loader:'forge'});
 let status=await mod.status();
 assert.equal(status.bundle.available,true);assert.equal('jar' in status.bundle,false);
 assert.deepEqual(status.instances.map(i=>[i.compatible,i.installed]),[[true,false],[false,false]]);
 await assert.rejects(mod.install(forge.id,{}),/Fabric mit Minecraft 1\.21\.1/);
 status=await mod.install(fabric.id,{fullbright:false,coordinates:true,evil:'x'});
 assert.deepEqual(planned,['P7dR8mSH']);
 const entry=status.instances.find(i=>i.id===fabric.id);assert.equal(entry.installed,true);assert.equal(entry.fabricApi,true);
 const saved=JSON.parse(await fs.readFile(path.join(store.directory(fabric.id),'config','carrotclient.json'),'utf8'));
 assert.equal(saved.fullbright,false);assert.equal(saved.coordinates,true);assert.equal('evil' in saved,false);
 await mod.install(fabric.id,{});assert.deepEqual(planned,['P7dR8mSH']);
 await mod.remove(fabric.id);assert.deepEqual(await mod.installedFiles(fabric.id),[]);
});

test('replaces an older jar before launch and reports a missing bundle',async context=>{
 const {store,mod}=await setup(context);const i=await store.create({name:'Old',version:'1.21.1',loader:'fabric'});
 await fs.mkdir(path.join(store.directory(i.id),'mods'),{recursive:true});await fs.writeFile(path.join(store.directory(i.id),'mods','carrotclient-mod-0.9.0-mc1.21.1.jar'),'old');
 assert.equal((await mod.status()).instances[0].outdated,true);
 await mod.sync(i.id);assert.deepEqual(await mod.installedFiles(i.id),['carrotclient-mod-1.0.0-mc1.21.1.jar']);
 const empty=await setup(context,{bundle:false});assert.equal((await empty.mod.bundle()).available,false);
 assert.deepEqual(validConfig({zoom:'yes',fpsDisplay:false}),{fpsDisplay:false});assert.equal(Object.keys(FEATURES).length,9);
});
