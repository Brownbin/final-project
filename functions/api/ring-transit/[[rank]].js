import { handleFlightRanks } from '../../../cloudflare/flight-ranks.mjs';
export async function onRequest({request,env}){return handleFlightRanks(request,env);}
