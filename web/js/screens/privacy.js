import { app, saveNow, restoreBackup } from '../app.js';
import { $, sheet, toast, confirmSheet } from '../ui.js';
import { ICON } from '../catalog.js';
import { plural } from '../util.js';
import { openTextFile, saveTextFile } from '../native.js';
import { seal, unseal } from '../backup.js';

export function privacyControls() {
  const n=globalThis.TimberlineNative;
  if (!n?.lockEnabled) return '';
  return `<div class="sh3">Device privacy</div>
    <button class="toggle" id="sLock" role="switch"><span>Lock Timberline<br><span class="small">Use your phone’s screen lock or supported biometrics when you return.</span></span><span class="sw2"></span></button>
    <button class="toggle" id="sScreens" role="switch"><span>Block screenshots<br><span class="small">Also hide previews in recent apps. Always on with app lock.</span></span><span class="sw2"></span></button>
    <p class="fine">Your ledger is encrypted on this device. Keep a password-protected backup before changing phones or uninstalling.</p>
    <div class="hr"></div>`;
}

export function bindPrivacy(el) {
  const n=globalThis.TimberlineNative;
  const lock=$('#sLock',el), screens=$('#sScreens',el);
  if (!lock) return;
  const update=()=>{
    const on=n.lockEnabled();
    lock.setAttribute('aria-checked', String(on));
    screens.setAttribute('aria-checked', String(on || n.screensPrivate()));
    screens.disabled=on;
  };
  update();
  lock.onclick=()=>n.changeLock(!n.lockEnabled());
  screens.onclick=()=>n.changeScreens(!n.screensPrivate());
  const stop=()=>window.removeEventListener('privacychange',update);
  window.addEventListener('privacychange',update);
  return stop;
}

function passwordForm(writing, perform) {
  const title=writing?'Protect your backup':'Unlock your backup';
  sheet(`<h2>${title}</h2><p class="sd">${writing ?
    'Includes your ledger, notes, radio history and forest. Use at least 10 characters. Keep this password somewhere safe. Timberline cannot recover it.' :
    'Enter the password you chose when exporting this file.'}</p>
    <label class="fld"><span>Password</span><input id="backupPass" type="password" maxlength="256" autocomplete="off"></label>
    ${writing?'<label class="fld"><span>Repeat password</span><input id="backupAgain" type="password" maxlength="256" autocomplete="off"></label>':''}
    <p class="sd" role="alert" id="backupError"></p>
    <button class="btn pri wide" id="backupGo">${ICON.lock} ${writing?'Save encrypted file':'Open backup'}</button>`,api=>{
    const pass=$('#backupPass',api.el), again=$('#backupAgain',api.el);
    const go=$('#backupGo',api.el), info=$('#backupError',api.el);
    go.onclick=async()=>{
      if (writing && pass.value.trim().length<10) { info.textContent='Use at least 10 characters.'; return; }
      if (again && pass.value!==again.value) { info.textContent='Passwords do not match.'; return; }
      if (!globalThis.crypto?.subtle) { info.textContent='Encryption unavailable. Update Android System WebView or use a secure browser.'; return; }
      go.disabled=true;
      info.textContent=writing?'Encrypting…':'Checking password…';
      try {
        const value=await perform(pass.value,api);
        if (api.closed) return;
        if (value?.error) { info.textContent=value.error; return; }
        api.close();
        if (writing) toast('Encrypted backup created.');
        else confirmRestore(value);
      } catch (e) { info.textContent=e.message==='cancelled'?'Cancelled.':'Could not process this file. Check storage and try again.'; }
      finally { go.disabled=false; }
    };
  },{label:title});
}

export function exportBackup() {
  const state=app.S;
  if (!state || state.demo) return;
  passwordForm(true,async(password,api)=>{
    const text=await seal(state,password);
    if (!api.closed) await saveTextFile('timberline-'+new Date().toISOString().slice(0,10)+'.json',text);
  });
}

function confirmRestore({state,legacy}) {
  confirmSheet('Replace this ledger?',(legacy?'This older file is unencrypted. Only use a copy you trust. ':'')+
    'Restore '+plural(state.txns.length,'entry','entries')+' and the saved forest? This replaces current progress. Reminders will be off.',
    'Replace',()=>{
      if (app.unsaved || app.S?.demo) return toast('Return to a saved personal ledger before restoring.');
      if (!restoreBackup(state)) return toast('Could not save the backup. Check device storage.');
      globalThis.TimberlineNative?.setReminder?.(false,20,30,'','');
      location.reload();
    },{danger:true});
}

export async function importBackup() {
  if (app.unsaved) return toast('Save your current changes first.');
  try {
    const text=await openTextFile(), value=await unseal(text);
    if (value.locked) passwordForm(false,p=>unseal(text,p));
    else if (value.error) toast(value.error);
    else confirmRestore(value);
  } catch(e) { if(e.message!=='cancelled') toast('Could not read this backup. Choose a file up to 16 MB.'); }
}

export function watchStorage() {
  const warning=document.createElement('div');
  warning.className='unsaved';
  warning.hidden=true;
  warning.innerHTML=`<div role="alert"><strong>Changes aren’t saved</strong><br>Keep Timberline open. Free up storage and retry, or save an encrypted backup.</div>
    <button class="btn sm pri">Retry</button><button class="btn sm gh">Back up</button>`;
  document.body.append(warning);
  const [retry,backup]=warning.querySelectorAll('button');
  retry.onclick=()=>{ if (saveNow()) toast('All changes saved.'); };
  backup.onclick=exportBackup;
  app.on('storage',failed=>{
    warning.hidden=!failed;
    document.body.classList.toggle('saveFailed',failed);
    if (failed) $('#toast')?.classList.remove('show');
  });
}

export function recovery() {
  const panel=$('#onboard');
  panel.hidden=false;
  panel.style.zIndex='50';
  panel.innerHTML=`<div class="body choose"><h2>Your ledger couldn’t open</h2>
    <p class="lead">Your existing file has been left in place. Try restarting Timberline. You can also choose a backup to replace it.</p>
    <div class="cta"><button class="btn pri" id="retryLoad">Try again</button><button class="btn gh" id="restoreLoad">Restore a backup</button></div></div>`;
  $('#retryLoad').onclick=()=>location.reload();
  $('#restoreLoad').onclick=importBackup;
}
