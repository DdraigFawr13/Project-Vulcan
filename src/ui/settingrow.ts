// A law's settings on its page (P4.8, 8U Slice 4): a thread with the knob at the one in force. One
// that would break the founding promise says so on its first tap, and a second sets it (8P Slice 5).
import type { HoursView } from '../worker/index.ts';
import { content } from '../content/index.ts';
import { el } from './dom.ts';
import { pad } from './panel.ts';

interface SettingLaw {
  id: string;
  name: string;
  settings: { id: string; name: string; short?: string }[];
}

/** What each setting of law `id` asks, from content: its sentence, or its hours. */
export function asks(id: string, setting: string, customary: HoursView): string {
  const law = content.laws.laws.find((l) => l.id === id);
  const s = law?.settings.find((x) => x.id === setting);
  if (s?.about) return s.about;
  if (id !== content.laws.laws[0]!.id) return '';
  const { from, to } = s?.hours ?? { from: customary.workFrom, to: customary.workTo };
  const winter = s?.winter ? `; in winter ${pad(s.winter.from)}:00 to ${pad(s.winter.to)}:00` : '';
  return `Work from ${pad(from)}:00 to ${pad(to)}:00${winter}.`;
}

/** A law's settings down a thread, the knob at the one in force, what each asks beside it. */
export function settingRow(
  law: SettingLaw,
  on: string,
  customary: HoursView,
  pick: (id: string) => void,
  warned?: string,
  warn?: string,
): HTMLElement {
  const row = el('div', { class: 'settings', role: 'group', 'aria-label': `${law.name} law` });
  for (const s of law.settings) {
    const say = asks(law.id, s.id, customary);
    const line = el('div', { class: s.id === on ? 'setting on' : 'setting' });
    const b = el(
      'button',
      { type: 'button', 'aria-pressed': String(s.id === on), 'data-setting': s.id },
      s.short ?? s.name,
    );
    line.append(b);
    if (say) {
      const id = `says-${law.id}-${s.id}`;
      b.setAttribute('aria-describedby', id);
      line.append(el('p', { id }, say));
    }
    if (warn && s.id === warned) {
      const p = el('p', { class: 'warn', role: 'alert' }, `${warn} Tap ${b.textContent} to do it.`);
      // Read, not answered, by a tap on its words.
      p.addEventListener('click', (e) => e.stopPropagation());
      line.append(p);
    }
    // The whole line answers a tap, the sentence too.
    line.addEventListener('click', () => s.id !== on && pick(s.id));
    row.append(line);
  }
  return row;
}
