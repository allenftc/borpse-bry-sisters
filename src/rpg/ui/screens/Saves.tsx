import { useEffect, useRef, useState } from 'react';
import type { Ctx } from '../../core/types';
import { levelFromXp } from '../../combat/damage';
import { capability, isHosted, type Downloads } from '../../core/hosted';
import { describe, fileName, parseSave, SaveError, toCode, toFile, type SaveData } from '../../core/saveFile';
import { Confirm, Screen } from '../Common';
import { Icon } from '../icons';
import { fmt } from '../util';

const sum = (d: SaveData) => { const s = describe(d, levelFromXp); return `level ${s.level}, ${s.quests} quest${s.quests === 1 ? '' : 's'} done, ${fmt(s.truffles)} truffles`; };

export function Saves({ c }: { c: Ctx }) {
  const [mine] = useState(() => c.save.snapshot());
  const [old] = useState(() => c.save.backup());
  const [code, setCode] = useState('');
  const [paste, setPaste] = useState('');
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [ask, setAsk] = useState<SaveData | null>(null);
  const [dl, setDl] = useState<Downloads | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const out = useRef<HTMLTextAreaElement>(null);
  const hosted = isHosted();
  useEffect(() => { if (hosted) void capability<Downloads>('downloads').then((d) => setDl(() => d)); }, [hosted]);
  useEffect(() => { if (mine) toCode(mine).then(setCode, () => setCode('')); }, [mine]);

  const download = async () => {
    if (!mine) return;
    const data = toFile(mine), filename = fileName(c.player.playerLevel());
    c.audio.sfx('ui_click');
    try {
      if (dl) await dl.save({ filename, data });
      else {
        const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })), a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setNote({ text: `Saved as ${filename}` });
    } catch { setNote({ text: 'The file was not saved. The save code below works too.', bad: true }); }
  };
  const copy = async () => {
    c.audio.sfx('ui_click');
    let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch { out.current?.select(); ok = document.execCommand('copy'); }
    setNote(ok ? { text: 'Code copied. Paste it somewhere safe.' } : { text: 'Copying is blocked here. Select the code and copy it yourself.', bad: true });
  };
  const load = async (text: string) => {
    setNote(null);
    try { setAsk(await parseSave(text)); } catch (e) { c.audio.sfx('denied'); setNote({ text: e instanceof SaveError ? e.message : 'That save could not be read.', bad: true }); }
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4_000_000) { setNote({ text: 'That file is far too big to be a save.', bad: true }); return; }
    await load(await f.text());
  };
  const swap = () => {
    if (!ask) return;
    if (c.save.replace(ask)) location.assign(location.pathname);
    else { setAsk(null); setNote({ text: 'This browser is not letting the game store anything, so the save could not be loaded.', bad: true }); }
  };
  return (
    <Screen c={c} menu="saves" title="Save files">
      <div className="two-up scroll" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
        <section className="pn">
          <h3>Take it with you</h3>
          {mine ? <>
            <p>Your farm: {sum(mine)}.</p>
            {(!hosted || dl) && <button className="btn" data-autofocus onClick={() => void download()}>Download save file</button>}
            <label className="lbl" htmlFor="savecode">Or copy it as a code</label>
            <textarea id="savecode" ref={out} className="code" readOnly value={code} rows={5} spellCheck={false} onFocus={(e) => e.currentTarget.select()} />
            <button className="btn ghost sm" disabled={!code} onClick={() => void copy()}>Copy code</button>
          </> : <p>There is no save on this device yet. Start a game, or load one from somewhere else.</p>}
        </section>
        <section className="pn">
          <h3>Load one</h3>
          <p>It replaces the farm on this device. The old one is kept, in case you change your mind.</p>
          <input ref={file} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void pick(f); }} />
          <button className="btn" onClick={() => file.current?.click()}>Choose a save file</button>
          <label className="lbl" htmlFor="savepaste">Or paste a code</label>
          <textarea id="savepaste" className="code" value={paste} rows={5} spellCheck={false} placeholder="BORPSE1.…" onChange={(e) => setPaste(e.target.value)} />
          <button className="btn ghost sm" disabled={!paste.trim()} onClick={() => void load(paste)}>Load code</button>
          {old && <div className="undo"><span>Before the last import: {sum(old)}.</span><button className="btn ghost sm" onClick={() => setAsk(old)}>Bring it back</button></div>}
        </section>
        <p className={note ? (note.bad ? 'note bad' : 'note') : 'note none'} role="status">{note && <><Icon n={note.bad ? 'x' : 'check'} />{note.text}</>}</p>
      </div>
      {ask && <Confirm danger={!!mine} title="Load this farm?" text={<>This save: {sum(ask)}.{mine && <> It takes the place of yours: {sum(mine)}.</>}</>} yes="Load it" onNo={() => setAsk(null)} onYes={swap} />}
    </Screen>
  );
}
