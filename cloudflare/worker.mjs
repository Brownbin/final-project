import {handleApi} from './api.js';
import {flightRankPath,handleFlightRanks} from './flight-ranks.mjs';
import {flightDuelPath,handleFlightDuel} from './flight-duel.mjs';
export {DuelRegistry,DuelRoom} from './flight-duel.mjs';

const preferStatic=new Map([
 ['/','/index.html'],
 ['/ring-transit/','/ring-transit/index.html'],
 ['/ring-transit/solo','/ring-transit/solo.html']
]);
export default {
 async fetch(request,env,ctx){
  const u=new URL(request.url);
  if(flightRankPath(u.pathname))return handleFlightRanks(request,env);
  if(flightDuelPath(u.pathname))return handleFlightDuel(request,env,ctx);
  if(u.pathname.startsWith('/api/'))return handleApi(request,env);
  if(request.method!=='GET'&&request.method!=='HEAD')return Response.json({error:'请求方法不支持'},{status:405});
  if(u.pathname==='/ring-transit'){u.pathname='/ring-transit/';return Response.redirect(u,308);}
  const asset=preferStatic.get(u.pathname);
  if(asset){u.pathname=asset;return env.ASSETS.fetch(new Request(u,request));}
  return env.ASSETS.fetch(request);
 }
};
