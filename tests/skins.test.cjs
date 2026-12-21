const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const AdmZip=require('adm-zip');
const {Skins,skinSize}=require('../electron/core/player-skin.cjs');

function png(width=64,height=64,tag=0){
 const b=Buffer.alloc(40);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(0x0d0a1a0a,4);b.writeUInt32BE(13,8);b.write('IHDR',12,'ascii');b.writeUInt32BE(width,16);b.writeUInt32BE(height,20);b[39]=tag;return b;
}
const textures=(url,slim)=>({properties:[{name:'textures',value:Buffer.from(JSON.stringify({textures:{SKIN:{url,...(slim?{metadata:{model:'slim'}}:{})}}})).toString('base64')}]});
const ok=body=>({ok:true,status:200,json:async()=>body,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.length)});
async function root(context){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carrot-skins-'));context.after(()=>fs.rm(dir,{recursive:true,force:true,maxRetries:5}));return dir;}
const ID='0123456789abcdef0123456789abcdef',URL1='http://textures.minecraft.net/texture/abc123';

test('accepts only 64x64 and legacy 64x32 png skins',()=>{
 assert.deepEqual(skinSize(png()),{width:64,height:64});
 assert.deepEqual(skinSize(png(64,32)),{width:64,height:32});
 assert.equal(skinSize(png(128,128)),null);
 assert.equal(skinSize(Buffer.from('nope')),null);
});

test('loads the signed-in account skin over https and keeps it for offline use',async context=>{
 const dir=await root(context),calls=[];let online=true,now=1000;
 const fetch=async url=>{calls.push(url);if(!online)throw new Error('offline');if(url.endsWith(ID))return ok(textures(URL1,true));if(url===URL1.replace('http:','https:'))return ok(png(64,64,7));return {ok:false,status:404};};
 const skins=new Skins({root:dir,fetch,now:()=>now});
 const first=await skins.forAccount({name:'Julian',id:ID});
 assert.equal(first.own,true);assert.equal(first.slim,true);assert.match(first.image,/^data:image\/png;base64,/);
 assert.ok(calls.includes('https://textures.minecraft.net/texture/abc123'));
 online=false;now+=60*60*1000;
 const again=await skins.forAccount({name:'Julian',id:ID});
 assert.equal(again.image,first.image);assert.equal(again.own,true);
});

test('uses Steve from a downloaded client jar when not signed in or offline',async context=>{
 const dir=await root(context),zip=new AdmZip();
 zip.addFile('assets/minecraft/textures/entity/player/wide/steve.png',png(64,64,9));
 await fs.mkdir(path.join(dir,'versions','1.21.1'),{recursive:true});zip.writeZip(path.join(dir,'versions','1.21.1','1.21.1.jar'));
 const skins=new Skins({root:dir,fetch:async()=>{throw new Error('offline');}});
 const none=await skins.forAccount(null),offline=await skins.forAccount({name:'Tester',id:'x',type:'offline'});
 assert.equal(none.own,false);assert.equal(none.slim,false);assert.equal(Buffer.from(none.image.split(',')[1],'base64')[39],9);
 assert.equal(offline.image,none.image);
});

test('falls back to the MHF_Steve profile and reports no image when nothing is reachable',async context=>{
 const dir=await root(context);
 const fetch=async url=>{if(url.endsWith('/MHF_Steve'))return ok({id:'c06f89064c8a49119c29ea1dbd1aab82'});if(url.endsWith('c06f89064c8a49119c29ea1dbd1aab82'))return ok(textures(URL1));if(url.startsWith('https://textures'))return ok(png());throw new Error('?');};
 assert.ok((await new Skins({root:dir,fetch}).forAccount(null)).image);
 const empty=await root(context);
 assert.deepEqual(await new Skins({root:empty,fetch:async()=>{throw new Error('offline');}}).forAccount(null),{image:null,slim:false,own:false});
});
