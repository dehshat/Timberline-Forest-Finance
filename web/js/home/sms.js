// Bank message detection. Only the SMS build of the Android app offers it, and only from Settings, never at first launch.

import { app } from './state.js';
import { attempt, closeSheet, confirm, err, item, on, sheet, toast } from './kit.js';
import { onSms, setSms, smsState } from '../native.js';
import { reviewSheet } from './money.js';

export function smsSheet() {
  const s = smsState(); if (!s) return; return s.on ? manage() : disclose();
}
function disclose() {
  sheet('Bank messages', `<p class="lead">Timberline can optionally recognise bank transaction messages on this device to help you review spending and savings. Message processing happens locally. Nothing is added to your financial records until you approve it. You can disable this feature at any time.</p>${err}<div class="stack"><button class="btn" data-a="yes">Allow transaction detection</button><button class="btn alt" data-a="no">Continue without access</button><button class="btn txt" data-a="more">Learn more</button></div>`, r => on(r, { yes: () => attempt(r, ask), no: () => closeSheet(), more }));
}
function ask() { onSms(s => { if (s.on) { manage(); toast('Detection is on'); } else { closeSheet(); toast('Left off. You can still paste a message to read it.'); } app.draw(); }); setSms(true); }
function more() {
  sheet('How detection works', `<ul class="stack"><li class="note"><b>New messages only</b><br>Timberline is told when a message arrives. It never opens your inbox or reads older messages.</li><li class="note"><b>Read, then dropped</b><br>The text is read in memory on this phone. One-time codes, offers and personal messages are thrown away. Only the amount, shop, day and last digits of a completed payment are kept as a suggestion.</li><li class="note"><b>You decide</b><br>A suggestion does nothing until you confirm it. The notification never shows an amount.</li><li class="note"><b>Never shared</b><br>Message text isn't sent to anyone, to a shared world, or to Pip.</li></ul><button class="btn" data-a="back">Back</button>`, r => on(r, { back: disclose }));
}
function manage() {
  const n = app.view.candidates.filter(c => c.source === 'SMS').length;
  sheet('Bank messages', `<p class="lead">Detection is on. When a payment message arrives, it waits here for you.</p><div>${item('see', 'bell', 'Waiting for review', n ? `${n} from messages` : 'Nothing right now')}${item('wipe', 'trash', 'Erase waiting suggestions', 'Also forgets which messages were already read')}</div><button class="btn alt" data-a="off">Turn detection off</button>`, r => on(r, {
    see: () => reviewSheet(), wipe: () => confirm('Erase waiting suggestions?', 'Entries you already confirmed stay.', 'Erase', () => { app.do('clearCandidates', { forget: true }); toast('Erased'); }),
    off: () => { onSms(() => { closeSheet(); toast('Detection is off'); app.draw(); }); setSms(false); },
  }));
}
