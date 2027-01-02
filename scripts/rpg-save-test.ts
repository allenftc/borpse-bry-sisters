/** Save files and codes: round trips, and refuses damaged or hostile ones. node scripts/run-ts.mjs scripts/rpg-save-test.ts */
import { parseSave, SaveError, toCode, toFile } from '../src/rpg/core/saveFile';
const ok = (c: boolean, m: string) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok  ', m); };
const bad = async (t: string, m: string) => { try { await parseSave(t); } catch (e) { ok(e instanceof SaveError, `${m}: ${(e as Error).message}`); return; } ok(false, m); };
const d = { player: { xp: 1234, x: 1.5 }, arsenal: { items: { truffle: 9 }, mods: [{ uid: 1, id: 'a' }] }, quests: { quests: { q1: { st: 'done' } } }, 'é': 'pig 🐷' };
ok(JSON.stringify(await parseSave(toFile(d))) === JSON.stringify(d), 'file round trip');
const code = await toCode(d);
ok(JSON.stringify(await parseSave(code)) === JSON.stringify(d), 'code round trip');
ok(JSON.stringify(await parseSave(`\n ${code.replace(/(.{40})/g, '$1\n')} `)) === JSON.stringify(d), 'wrapped code round trip');
const evil = await parseSave(toFile(d).replace('"player":{', '"__proto__":{"x":1},"player":{"__proto__":{"y":1},'));
ok(!('y' in (evil.player as object)) && !('x' in evil), 'prototype keys dropped');
await bad('', 'empty'); await bad('hello', 'not a save'); await bad(code.slice(0, 60), 'cut code'); await bad('{"a":1}', 'other json'); await bad('{', 'broken json');
await bad(toFile({ player: { xp: 'no' } }), 'no xp'); await bad(toFile({ ...d, n: '<img src=x>' }), 'markup');
await bad(toFile(d).replace('"v":1', '"v":2'), 'newer'); await bad(await toCode({ ...d, big: Array(2e6).fill(0) }), 'zip bomb');
