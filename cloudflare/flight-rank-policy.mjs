// Shared by local SQLite and Cloudflare D1 adapters. The victory signal
// is a client report, not an authoritative replay or anti-cheat system.
export const MIN_RUN_MS=65_000;
export const MAX_RUN_MS=4*60*60_000;
export function serverElapsed(row,now){
 return row.accumulated_ms+(row.active_since===null?0:Math.max(0,now-row.active_since));
}
export function validVictory(body,elapsed){
 return body.result==='win'&&body.firstWave===5&&body.escaped===3&&body.carrierDefeated===true&&
  Number.isSafeInteger(body.clientElapsedMs)&&body.clientElapsedMs>=MIN_RUN_MS-2000&&body.clientElapsedMs<=elapsed+6000&&body.clientElapsedMs>=elapsed*.48;
}
