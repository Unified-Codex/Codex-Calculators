export default {async fetch(req){
  const url=new URL(req.url),body=await req.json();
  if(url.hostname==='challenges.cloudflare.com'&&body.secret==='isolated'){
    return Response.json({success:true,hostname:body.response});
  }
  if(url.hostname==='discord.com'&&url.searchParams.get('wait')==='true'&&body.allowed_mentions?.parse?.length===0&&body.embeds?.[0]?.description==='Synthetic runtime fixture'){
    return Response.json({id:'42'});
  }
  return Response.json({ok:false},{status:400});
}};
