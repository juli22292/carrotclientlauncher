const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/core/store.cjs');
const {ClientMod,FEATURES,validConfig,versionLabel}=require('../electron/core/client-mod.cjs');

async function setup(context,{bundle=true}={}){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'carrot-client-mod-'));
 context.after(()=>fs.rm(root,{recursive:true,force:true,maxRetries:5}));
 const store=await new Store(path.join(root,'data')).init(),bundleDir=path.join(root,'bundle');
 await fs.mkdir(bundleDir,{recursive:true});
 if(bundle){await fs.writeFile(path.join(bundleDir,'carrotclient-mod-1.0.0-mc1.21.1.jar'),'jar');await fs.writeFile(path.join(bundleDir,'mod-info.json'),JSON.stringify({version:'1.0.0',minecraft:'1.21.1',loader:'fabric',file:'carrotclient-mod-1.0.0-mc1.21.1.jar'}));}
 const planned=[];
 const ids={'fabric-api.jar':'fabric-api','appleskin.jar':'appleskin'},files={P7dR8mSH:'fabric-api.jar',EsAfCjCV:'appleskin.jar'};let target='';
 const content={guard(){},async mods(id){const dir=path.join(store.directory(id),'mods');try{return (await fs.readdir(dir)).filter(n=>ids[n.replace(/\.disabled$/,'')]).map(n=>({file:n,modId:ids[n.replace(/\.disabled$/,'')],enabled:!n.endsWith('.disabled')}));}catch{return [];}},
  async plan(id,project){planned.push(project);target=path.join(store.directory(id),'mods',files[project]);return {key:'k'};},async installPlan(){await fs.writeFile(target,'jar');},
  async toggleMod(id,file){const dir=path.join(store.directory(id),'mods');await fs.rename(path.join(dir,file),path.join(dir,file.endsWith('.disabled')?file.slice(0,-9):file+'.disabled'));}};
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
 assert.deepEqual(planned,['P7dR8mSH','EsAfCjCV']);
 const entry=status.instances.find(i=>i.id===fabric.id);assert.equal(entry.installed,true);assert.equal(entry.fabricApi,true);assert.equal(entry.appleSkin,true);
 const saved=JSON.parse(await fs.readFile(path.join(store.directory(fabric.id),'config','carrotclient.json'),'utf8'));
 assert.equal(saved.fullbright,false);assert.equal(saved.coordinates,true);assert.equal('evil' in saved,false);
 await mod.install(fabric.id,{});assert.deepEqual(planned,['P7dR8mSH','EsAfCjCV']);
 await mod.install(fabric.id,{appleSkin:false});assert.equal((await mod.status()).instances.find(i=>i.id===fabric.id).appleSkin,false);
 await mod.install(fabric.id,{appleSkin:true});assert.equal((await mod.status()).instances.find(i=>i.id===fabric.id).appleSkin,true);assert.equal(planned.length,2);
 await mod.remove(fabric.id);assert.deepEqual(await mod.installedFiles(fabric.id),[]);
});

test('replaces an older jar before launch and reports a missing bundle',async context=>{
 const {store,mod}=await setup(context);const i=await store.create({name:'Old',version:'1.21.1',loader:'fabric'});
 await fs.mkdir(path.join(store.directory(i.id),'mods'),{recursive:true});await fs.writeFile(path.join(store.directory(i.id),'mods','carrotclient-mod-0.9.0-mc1.21.1.jar'),'old');
 assert.equal((await mod.status()).instances[0].outdated,true);
 assert.equal(await mod.sync(i.id),true);assert.deepEqual(await mod.installedFiles(i.id),['carrotclient-mod-1.0.0-mc1.21.1.jar']);
 assert.deepEqual((await fs.readdir(path.join(store.directory(i.id),'mods'))).sort(),['appleskin.jar','carrotclient-mod-1.0.0-mc1.21.1.jar','fabric-api.jar']);
 assert.equal(await mod.sync(i.id),false);
 const empty=await setup(context,{bundle:false});assert.equal((await empty.mod.bundle()).available,false);
 assert.deepEqual(validConfig({zoom:'yes',fpsDisplay:false}),{fpsDisplay:false});assert.equal(Object.keys(FEATURES).length,8);
});

test('picks the jar for the Minecraft version of each instance and switches off a jar for another version',async context=>{
 const {store,mod}=await setup(context,{bundle:false});
 const dir=mod.bundleDirs[1];
 for(const v of ['1.20.1','1.21.4'])await fs.writeFile(path.join(dir,`carrotclient-mod-2.0.0-mc${v}.jar`),'jar '+v);
 await fs.writeFile(path.join(dir,'mod-info.json'),JSON.stringify({version:'2.0.0',loader:'fabric',minecraft:'1.21.4',file:'carrotclient-mod-2.0.0-mc1.21.4.jar',builds:[{minecraft:'1.20.1',file:'carrotclient-mod-2.0.0-mc1.20.1.jar'},{minecraft:'1.21.4',file:'carrotclient-mod-2.0.0-mc1.21.4.jar'},{minecraft:'1.21.8',file:'missing.jar'}]}));
 const bundle=await mod.bundle();assert.deepEqual(bundle.versions,['1.20.1','1.21.4']);assert.equal(bundle.minecraft,'1.21.4');
 const old=await store.create({name:'Old',version:'1.20.1',loader:'fabric'}),other=await store.create({name:'Other',version:'1.21.1',loader:'fabric'});
 const status=await mod.status();
 assert.equal(status.instances.find(i=>i.id===old.id).compatible,true);assert.equal(status.instances.find(i=>i.id===other.id).compatible,false);assert.equal('builds' in status.bundle,false);
 await mod.install(old.id,{});
 assert.equal(await fs.readFile(path.join(store.directory(old.id),'mods','carrotclient-mod-2.0.0-mc1.20.1.jar'),'utf8'),'jar 1.20.1');
 await assert.rejects(mod.install(other.id,{}),/1\.20\.1, 1\.21\.4/);
 store.instance(old.id).version='1.21.1';
 assert.equal(await mod.sync(old.id),false);
 assert.deepEqual(await fs.readdir(path.join(store.directory(old.id),'mods')).then(n=>n.filter(f=>f.startsWith('carrotclient'))),['carrotclient-mod-2.0.0-mc1.20.1.jar.disabled']);
});

test('one jar serves several Minecraft versions and AppleSkin is left out where it does not exist',async context=>{
 const {store,mod,planned}=await setup(context,{bundle:false});
 const dir=mod.bundleDirs[1],file='carrotclient-mod-3.0.0-mc1.16.2.jar';
 await fs.writeFile(path.join(dir,file),'jar');
 await fs.writeFile(path.join(dir,'mod-info.json'),JSON.stringify({version:'3.0.0',loader:'fabric',minecraft:'1.16.5',file,builds:['1.16.2','1.16.3','1.16.4','1.16.5'].map(minecraft=>({minecraft,file}))}));
 assert.deepEqual((await mod.bundle()).versions,['1.16.2','1.16.3','1.16.4','1.16.5']);
 const without=await store.create({name:'Ohne',version:'1.16.3',loader:'fabric'}),withIt=await store.create({name:'Mit',version:'1.16.5',loader:'fabric'});
 let status=await mod.install(without.id,{appleSkin:true});
 assert.deepEqual(planned,['P7dR8mSH']);
 let entry=status.instances.find(i=>i.id===without.id);assert.deepEqual([entry.installed,entry.outdated,entry.fabricApi,entry.appleSkin,entry.appleSkinAvailable],[true,false,true,false,false]);
 status=await mod.install(withIt.id,{appleSkin:true});
 entry=status.instances.find(i=>i.id===withIt.id);assert.deepEqual([entry.appleSkin,entry.appleSkinAvailable],[true,true]);
});

test('accepts Fabric API builds that still use the old mod id',async context=>{
 const {store,mod,planned}=await setup(context);const i=await store.create({name:'Alt',version:'1.21.1',loader:'fabric'});
 mod.content.mods=async()=>[{file:'fabric-api-0.42.0+1.16.jar',modId:'fabric',enabled:true}];
 const status=await mod.install(i.id,{appleSkin:false});
 assert.deepEqual(planned,[]);assert.equal(status.instances[0].fabricApi,true);
});

test('names many versions as a range',()=>{
 assert.equal(versionLabel(['1.20.1','1.21.4']),'1.20.1, 1.21.4');
 assert.equal(versionLabel(['1.16','1.16.1','1.16.2','1.16.3','26.4.1']),'1.16 – 26.4.1');
});

test('uses the JDK when a Java generation has no JRE',async()=>{
 const {javaPackage}=require('../electron/core/engine.cjs'),asked=[];
 const found=await javaPackage(16,undefined,async url=>{asked.push(new URL(url).searchParams.get('image_type'));return asked.length===1?[]:[{binary:{package:{link:'https://example.invalid/jdk.zip'}}}];});
 assert.deepEqual(asked,['jre','jdk']);assert.equal(found.link,'https://example.invalid/jdk.zip');
 assert.equal(await javaPackage(99,undefined,async()=>[]),null);
});
