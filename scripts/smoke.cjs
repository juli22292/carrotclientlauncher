const { _electron: electron, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'carrot-ui-'));
  const app = await electron.launch({args:['.'],env:{...process.env,CARROT_DATA_DIR:root,CARROT_DISABLE_DISCORD:'1',CARROT_DISABLE_UPDATES:'1'},timeout:60000});
  let errors=[];
  try {
    await app.evaluate(({shell},live)=>{
      globalThis.carrotOpenedUrls=[];globalThis.carrotLoginClients=[];
      shell.openExternal=async url=>{globalThis.carrotOpenedUrls.push(url);};
      if(!live){
        const original=globalThis.fetch;
        globalThis.fetch=async(url,options)=>{
          if(url==='https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode'){
            globalThis.carrotLoginClients.push(options.body.get('client_id'));
            return new Response(JSON.stringify({device_code:'ui-test-private',user_code:'TESTCODE',verification_uri:'https://www.microsoft.com/link',expires_in:900,interval:5}),{status:200});
          }
          if(url==='https://login.microsoftonline.com/consumers/oauth2/v2.0/token')return new Response(JSON.stringify({error:'authorization_pending'}),{status:400});
          return original(url,options);
        };
      }
    },process.env.CARROT_LIVE_LOGIN_TEST==='1');
    const page = await app.firstWindow(); page.on('pageerror',e => errors.push(e.message));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.getByRole('heading',{name:'Schön, dass du da bist.'}).waitFor();
    await page.waitForFunction(() => document.querySelector('.statusbar')?.textContent.includes('Aktuell:'));
    await fs.mkdir('test-results',{recursive:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:'test-results/first-run.png'});
    await page.getByRole('button',{name:'Neue Instanz',exact:true}).click();
    await page.getByPlaceholder('Zum Beispiel: Meine Survival-Welt').pressSequentially('Karottenwelt',{delay:20});
    assert.equal(await page.getByPlaceholder('Zum Beispiel: Meine Survival-Welt').inputValue(),'Karottenwelt');
    await page.getByRole('button',{name:'Instanz erstellen',exact:true}).click();
    await page.getByRole('heading',{name:'Karottenwelt',exact:true}).waitFor();
    assert.equal((await page.evaluate(() => window.carrot.getData())).instances.length,1);
    const initial=await page.evaluate(()=>window.carrot.getData());
    assert.equal(initial.microsoftClientId,'2d4bee70-d128-4d81-9f2a-693b76ee6aab');
    assert.equal(initial.account,null);assert.equal('username' in initial.settings,false);assert.equal('microsoftClientId' in initial.settings,false);
    assert.equal(/demo/i.test(await page.locator('body').innerText()),false);
    assert.equal(/lokal|ganz bei dir/i.test(await page.locator('body').innerText()),false);
    assert.equal(await page.locator('.instance-cover .instance-image').getAttribute('src'),'./instance-landscape.png');
    assert.equal(await page.locator('.instance-cover .block-art').count(),0);
    const launchError=await page.evaluate(async id=>{try{await window.carrot.launch(id);return null;}catch(error){return error.message;}},initial.instances[0].id);
    assert.match(launchError,/melde dich/);assert.equal((await page.evaluate(()=>window.carrot.getData())).status.jobs.length,0);
    await page.getByRole('button',{name:'Karottenwelt starten'}).click();
    await page.getByRole('dialog',{name:'Willkommen bei CarrotClient'}).waitFor();
    await page.getByRole('button',{name:'Mit Microsoft anmelden',exact:true}).last().click();
    await page.getByRole('button',{name:'Anmeldecode kopieren'}).waitFor({timeout:30000});
    assert.equal((await app.evaluate(()=>globalThis.carrotOpenedUrls))[0],'https://www.microsoft.com/link');
    if(process.env.CARROT_LIVE_LOGIN_TEST!=='1')assert.deepEqual(await app.evaluate(()=>globalThis.carrotLoginClients),['2d4bee70-d128-4d81-9f2a-693b76ee6aab']);
    await page.screenshot({path:'test-results/microsoft-login.png'});
    await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
    await page.waitForFunction(async()=> (await window.carrot.getData()).authState.state==='idle');
    assert.equal((await page.evaluate(()=>window.carrot.getData())).account,null);
    await page.locator('.account-button').click();
    await page.getByRole('tab',{name:'Cracked / Offline',exact:true}).click();
    await page.getByRole('textbox',{name:'Offline-Spielername'}).fill('Steve');
    await page.screenshot({path:'test-results/offline-profile.png'});
    await page.getByRole('button',{name:'Offline-Profil verwenden',exact:true}).click();
    await page.waitForFunction(async()=>(await window.carrot.getData()).account?.type==='offline');
    const offline=await page.evaluate(()=>window.carrot.getData());
    assert.deepEqual(offline.account,{type:'offline',name:'Steve',id:'5627dd98e6be3c21b8a8e92344183641'});
    assert.equal(await app.evaluate(()=>globalThis.carrotOpenedUrls.length),1);
    await page.locator('.account-button').click();
    await page.getByRole('tab',{name:'Microsoft',exact:true}).click();
    await page.waitForFunction(async()=>(await window.carrot.getData()).account===null);
    await page.getByRole('tab',{name:'Cracked / Offline',exact:true}).click();
    assert.equal(await page.getByRole('textbox',{name:'Offline-Spielername'}).inputValue(),'Steve');
    await page.getByRole('button',{name:'Offline-Profil verwenden',exact:true}).click();
    await page.waitForFunction(async()=>(await window.carrot.getData()).account?.type==='offline');
    await page.locator('.account-button').click();
    await page.getByRole('button',{name:'Abmelden',exact:true}).click();
    await page.waitForFunction(async()=>(await window.carrot.getData()).account===null);
    await page.getByRole('button',{name:'Karottenwelt verwalten'}).click();
    await page.getByRole('tab',{name:'Einstellungen',exact:true}).click();
    await page.getByRole('textbox',{name:'Name der Instanz'}).fill('Meine Karottenwelt');
    await page.getByRole('button',{name:'Speichern',exact:true}).click();
    await page.getByRole('heading',{name:/^Meine Karottenwelt\.?$/}).last().waitFor();
    await page.getByRole('button',{name:'Zurück zur Bibliothek',exact:true}).click();
    await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
    await page.getByRole('switch',{name:'Launcher beim Spielen minimieren'}).click();
    assert.equal(await page.getByRole('switch',{name:'Discord-Aktivität anzeigen'}).getAttribute('aria-checked'),'true');
    await page.getByRole('switch',{name:'Discord-Aktivität anzeigen'}).click();
    await page.getByRole('button',{name:'Änderungen speichern'}).click();
    assert.equal((await page.evaluate(() => window.carrot.getData())).settings.minimizeOnLaunch,false);
    assert.equal((await page.evaluate(() => window.carrot.getData())).settings.discordRichPresence,false);
    await page.getByRole('button',{name:'Entdecken',exact:true}).click();
    await page.locator('.project-card:not(.skeleton)').first().waitFor({timeout:30000});
    await page.getByRole('textbox',{name:'Modrinth durchsuchen'}).fill('sodium');
    await page.getByRole('heading',{name:'Sodium',exact:true}).waitFor({timeout:30000});
    await page.getByRole('button',{name:'Startseite',exact:true}).click();
    await fs.mkdir('test-results',{recursive:true});
    await page.locator('.toast .icon-button').click().catch(()=>{});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:'test-results/home.png'});
    await page.getByRole('button',{name:'Neue Instanz',exact:true}).click();
    await page.getByRole('dialog').waitFor();
    await page.screenshot({path:'test-results/create.png'});
    await page.getByRole('button',{name:'Schließen',exact:true}).click();
    await page.getByRole('button',{name:'Bibliothek',exact:false}).first().click();
    await page.getByRole('button',{name:'Meine Karottenwelt verwalten'}).click();
    await page.getByRole('tab',{name:'Einstellungen',exact:true}).click();
    await page.getByRole('button',{name:'Instanz archivieren',exact:true}).click();
    await page.getByRole('dialog',{name:'Instanz archivieren?'}).getByRole('button',{name:'Archivieren',exact:true}).click();
    await page.getByRole('heading',{name:'Noch keine Instanz vorhanden'}).waitFor();
    assert.equal((await page.evaluate(() => window.carrot.getData())).instances.length,0);
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1080,720));
    await page.getByRole('button',{name:'Startseite',exact:true}).click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:'test-results/compact.png'});
    await page.locator('.account-button').click();
    await page.getByRole('tab',{name:'Cracked / Offline',exact:true}).click();
    await page.getByRole('textbox',{name:'Offline-Spielername'}).fill('Steve');
    await page.getByRole('button',{name:'Offline-Profil verwenden',exact:true}).click();
    await page.waitForFunction(async()=>(await window.carrot.getData()).account?.type==='offline');
    await page.locator('.account-button').click();
    await page.getByText('5627dd98-e6be-3c21-b8a8-e92344183641',{exact:true}).waitFor();
    assert.equal(await page.locator('.modal').evaluate(element=>{const r=element.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),true);
    await page.screenshot({path:'test-results/compact-offline.png'});
    await page.getByRole('dialog').getByRole('button',{name:'Schließen',exact:true}).first().click();
    await app.evaluate(({BrowserWindow,ipcMain})=>{
      const win=BrowserWindow.getAllWindows()[0];win.setSize(1440,940);
      globalThis.carrotUpdateCalls=[];
      globalThis.carrotUpdateInteractions=[];
      let state={enabled:true,status:'available',currentVersion:'0.0.7',version:'0.0.8',progress:0,transferred:0,total:1000,lastChecked:Date.now(),error:''};
      globalThis.carrotSendUpdate = (patch = {}) => {
        state = {...state, ...patch};
        win.webContents.send('carrot:update', state);
        return state;
      };
      for (const method of ['checkForUpdates', 'setUpdateInteractionBusy']) ipcMain.removeHandler('carrot:'+method);
      ipcMain.handle('carrot:checkForUpdates',()=>{
        globalThis.carrotUpdateCalls.push('check');
        return globalThis.carrotSendUpdate({ status:'downloading', error:'', progress:50, transferred:500 });
      });
      ipcMain.handle('carrot:setUpdateInteractionBusy',(_event, token, busy)=>{
        globalThis.carrotUpdateInteractions.push({ token, busy });
      });
      globalThis.carrotSendUpdate();
    });
    await page.getByRole('button',{name:'Update anzeigen',exact:true}).click();
    const updates = page.getByRole('region',{name:'Launcher-Updates',exact:true});
    await updates.getByRole('heading',{name:'Launcher-Updates',exact:true}).waitFor();
    await expect(updates.getByText('Der Download von Version 0.0.8 startet automatisch.',{exact:true})).toBeVisible();
    await expect(updates.getByRole('button',{name:/Update installieren|Update herunterladen/})).toHaveCount(0);

    await app.evaluate(()=>globalThis.carrotSendUpdate({status:'error',error:'Die Update-Prüfung ist fehlgeschlagen.'}));
    await updates.getByRole('button',{name:'Erneut prüfen',exact:true}).click();
    await expect(updates.getByRole('progressbar',{name:'Launcher-Update'})).toHaveAttribute('aria-valuenow','50');
    assert.deepEqual(await app.evaluate(()=>globalThis.carrotUpdateCalls),['check']);

    await app.evaluate(({BrowserWindow})=>{
      BrowserWindow.getAllWindows()[0].webContents.send('carrot:status',{jobs:[],running:['test-game']});
      globalThis.carrotSendUpdate({status:'downloaded',progress:100,transferred:1000});
    });
    await expect(updates.getByText('Das Update wird nach dem Spielen und nach laufenden Vorgängen automatisch installiert.',{exact:true})).toBeVisible();
    await page.screenshot({path:'test-results/updates-downloaded.png'});
    await app.evaluate(({BrowserWindow})=>{
      BrowserWindow.getAllWindows()[0].webContents.send('carrot:status',{jobs:[],running:[]});
      globalThis.carrotSendUpdate({status:'installing'});
    });
    await expect(updates.getByText('Das Update wird installiert. Der Launcher startet danach neu.',{exact:true})).toBeVisible();
    await expect(updates.getByRole('button',{name:'Jetzt prüfen',exact:true})).toBeDisabled();
    assert.deepEqual(await app.evaluate(()=>globalThis.carrotUpdateCalls),['check']);

    await app.evaluate(()=>globalThis.carrotSendUpdate({enabled:false,status:'disabled',version:null,disabledReason:'portable'}));
    await expect(updates.getByText('Automatische Updates sind für die installierte Ausgabe verfügbar.',{exact:true})).toBeVisible();
    await expect(updates.getByRole('button')).toHaveCount(0);

    // The restart stays blocked when the draft and a modal overlap.
    await page.getByRole('switch',{name:'Launcher beim Spielen minimieren'}).click();
    await page.getByRole('button',{name:'Profil wählen',exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Schließen',exact:true}).first().click();
    await expect.poll(async()=> (await app.evaluate(()=>globalThis.carrotUpdateInteractions)).at(-1)?.busy).toBe(true);
    await page.getByRole('button',{name:'Verwerfen',exact:true}).click();
    await expect.poll(async()=> (await app.evaluate(()=>globalThis.carrotUpdateInteractions)).at(-1)?.busy).toBe(false);
    assert.deepEqual(errors,[]);
    console.log('PASS: native UI shows auto-update progress, deferred restart, retry and portable status; unsaved drafts and dialogs block restart. Both profile modes, Microsoft flow and compact layout passed without renderer errors.');
    console.log('Test data: '+root);
  } finally { await app.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
