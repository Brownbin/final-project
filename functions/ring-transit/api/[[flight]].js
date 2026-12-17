export async function onRequest({request,env}){
 if(!env.FLIGHT_PK)return Response.json({error:'飞船联机服务尚未配置'},{status:503,headers:{'Cache-Control':'no-store'}});
 // Preserve the original Pages URL/Origin. The private Worker owns the rooms;
 // browser requests and responses stay on the Pages hostname.
 return env.FLIGHT_PK.fetch(request);
}
