// Join a server (section 6, Join a server): address, name and password on the ground tile, the server's answer.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { ANSWERS } from '../sample/menus';
import { CREW, seat } from '../sample/crew';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { type JoinView, type JoinWords, RETRY_WAIT, joinScreen } from './menus/join';

const NAME_CHAR = /[A-Za-z0-9 _-]/;
const validAddress = (a: string) => /^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(a.trim());
const validName = (n: string) => n.length >= 1 && n.length <= 16 && [...n].every((c) => NAME_CHAR.test(c));

// The sample server is the crew's: the names of those who are here are taken.
const TAKEN = CREW.filter((m) => m.online).map((m) => m.name);
const PASSWORD = 'yavas';

export const SAMPLE_JOIN_WORDS: JoinWords = {
  title: 'Join a world', address: 'Address', addressHint: 'host:port, as 192.168.1.20:8080', name: 'Name', password: 'Password, if it has one', join: 'Join', back: 'Back',
  tryIn: (n) => `Try again in ${n} s`, tryAgain: 'Try again',
};

function sample(name: string, init: Pick<JoinView, 'name' | 'password' | 'answer' | 'retryAt'> & { address: string }): NamedScreen {
  const st = { ...init };
  return {
    name, title: `Join a server${init.answer && !init.answer.ok ? `, ${init.answer.text.toLowerCase()}` : ''}`, world: false,
    build: (ui) => joinScreen({
      ...st, words: SAMPLE_JOIN_WORDS, askPassword: true,
      ready: validAddress(st.address) && validName(st.name),
      hints: st.name ? {} : { name: 'Type a name to join' },
      onAddress: (t) => { st.address = t; st.retryAt = undefined; st.answer = validAddress(t) ? ANSWERS.here : undefined; ui.invalidate(); },
      onName: (t) => {
        if (t === st.name) return;
        const was = validName(st.name), had = !!st.name; st.name = t;
        if (st.answer?.field === 'name') { st.answer = undefined; ui.invalidate(); } else if (was !== validName(t) || had !== !!t) ui.invalidate();
      },
      onPassword: (t) => { if (t === st.password) return; st.password = t; if (st.answer?.field === 'password') { st.answer = undefined; ui.invalidate(); } },
      onJoin: () => {
        // A full server stays full in the sample: each try waits the whole wait again.
        if (st.answer === ANSWERS.full) { st.retryAt = ui.t + RETRY_WAIT; ui.invalidate(); return; }
        st.answer = TAKEN.includes(st.name) ? ANSWERS.taken : st.password && st.password !== PASSWORD ? ANSWERS.password : undefined;
        if (st.answer) { ui.invalidate(); return; }
        go('loading-server');
      },
      onBack: () => go('title'),
    }, ui),
  };
}

export const SCREENS: NamedScreen[] = [
  sample('join', { address: 'spark.local:8420', name: '', password: '', answer: ANSWERS.here }),
  sample('join-taken', { address: 'spark.local:8420', name: seat(2).name, password: '', answer: ANSWERS.taken }),
  // The answer came as the page opened; the wait is held whole for the first three seconds, as moving samples are.
  sample('join-full', { address: 'spark.local:8420', name: 'Posak-of-Vana', password: 'yavas', answer: ANSWERS.full, retryAt: 3 + RETRY_WAIT }),
];
