// prints SQL that makes the `creatures` table match js/creatures.js exactly
const C=require('../js/creatures.js').list;
const q=s=>s==null?'null':"'"+String(s).replace(/'/g,"''")+"'";
const rows=C.map((c,i)=>`(${q(c.key)},${q(c.name)},array[${c.tags.map(q).join(',')}]::text[],${c.round||'null'},${q(c.desc)},${q(c.tip)},${i})`);
console.log(`begin;
insert into public.creatures (key,name,tags,arcade_round,description,tip,sort) values
${rows.join(',\n')}
on conflict (key) do update set name=excluded.name,tags=excluded.tags,arcade_round=excluded.arcade_round,description=excluded.description,tip=excluded.tip,sort=excluded.sort,updated_at=now();
delete from public.creatures where key not in (${C.map(c=>q(c.key)).join(',')});
commit;`);
