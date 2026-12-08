// Accept the current production wire format and readable source/previous cached catalogs.
window.decodeCodexDrops = data => {
  if(data?.schema===2)return data;
  const {dictionaries,columns,...meta}=data||{};
  if(meta.schema!==3||!Array.isArray(columns)||columns.length!==8||
     !Array.isArray(dictionaries)||dictionaries.length!==8||!dictionaries.every(Array.isArray)||
     !columns.every(c=>Array.isArray(c)&&c.length===columns[0].length))throw Error('Invalid drop columns');
  const rows=columns[0].map((_,i)=>columns.map((c,j)=>{
    const index=c[i];
    if(!Number.isInteger(index)||index<0||index>=dictionaries[j].length)throw Error('Invalid drop index');
    return dictionaries[j][index];
  }));
  return {...meta,schema:2,rows};
};
