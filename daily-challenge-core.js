export const DAILY_SECONDS=30;
const DAY=86400000, BEIJING=8*3600000;
export const DAILY_GAMES=Object.freeze([
  Object.freeze({game:'tap',title:'星港速点',goal:15,cap:400,hint:'30 秒内连点最底下一排的行星头像。'}),
  Object.freeze({game:'merge',title:'星云合成',goal:30,cap:1000000,hint:'在 30 秒内，把同级行星叠到一起合成。'}),
  Object.freeze({game:'flap',title:'星翼穿梭',goal:3,cap:50,hint:'点击画面或按空格起飞，每穿过一组星环得一分。'}),
  Object.freeze({game:'puzzle',title:'星海2048',goal:56,cap:1000000,hint:'30 秒倒计时：移动整盘，用相同方块合并得分。'}),
  Object.freeze({game:'aim',title:'星际定位练习',goal:600,cap:1000000,hint:'点击行星圆靶躲开流星炸弹，误击扣 100 分。'})
]);
export function dailyPlan(now=Date.now()){
  const day=Math.floor((now+BEIJING)/DAY);
  const index=((day%DAILY_GAMES.length)+DAILY_GAMES.length)%DAILY_GAMES.length;
  let seed=0x811c9dc5;
  const date=new Date(day*DAY).toISOString().slice(0,10);
  for(const ch of 'stellafolk-daily-v1:'+date)seed=Math.imul(seed^ch.charCodeAt(0),0x01000193);
  return {...DAILY_GAMES[index],date,seed:(seed>>>0)||1,duration:DAILY_SECONDS,resetAt:(day+1)*DAY-BEIJING,serverNow:now};
}
