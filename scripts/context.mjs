import fs from 'node:fs';
const tools=JSON.parse(fs.readFileSync(new URL('../tools.json',import.meta.url)));
const id=process.argv[2];
if(!Object.hasOwn(tools,id)){
  console.error('Choose a tool: '+Object.keys(tools).join(', '));process.exit(1);
}
console.log(['tools.json','templates/'+id+'.html','templates/icons/'+id+'.html',...tools[id].scripts].join('\n'));
