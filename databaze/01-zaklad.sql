-- Bingo 2027: databáze
-- Tabulky jsou v neveřejném schématu. Zvenku jdou volat jen funkce public.bingo_*,
-- a každá nejdřív ověří osobní kód z pozvánky. Kódy se ukládají jen jako otisk (sha256).
create schema if not exists bingo;
revoke all on schema bingo from public;

create table bingo.hraci(
  id smallint generated always as identity primary key,
  jmeno text not null check (length(jmeno) between 1 and 14),
  otisk bytea not null unique,
  spravce boolean not null default false,
  prisla timestamptz,
  karta jsonb,
  ostrov jsonb,
  vyhrala timestamptz,
  zalozeno timestamptz not null default now()
);
create unique index on bingo.hraci(lower(jmeno));
create table bingo.fotky(
  id text primary key check (id ~ '^[a-z0-9-]{8,60}$'),
  hrac smallint not null references bingo.hraci on delete cascade,
  data text not null check (length(data) < 700000 and data ~ '^data:image/jpeg;base64,'),
  kdy timestamptz not null default now()
);
create table bingo.prispevky(
  id text primary key check (id ~ '^[a-z0-9-]{8,60}$'),
  hrac smallint not null references bingo.hraci on delete cascade,
  cil smallint not null check (cil between 0 and 15),
  nazev text not null, popis text not null default '',
  hodnota int not null, z int not null,
  kdy timestamptz not null default now(),
  slova text not null default '' check (length(slova) <= 300),
  foto text references bingo.fotky on delete set null,
  maly boolean not null default false
);
create index on bingo.prispevky(kdy desc);
create table bingo.reakce(
  prispevek text references bingo.prispevky on delete cascade,
  hrac smallint references bingo.hraci on delete cascade,
  druh text check (druh in ('srdce','laska','smich','usmev','dojeti','uau','parada','hvezda','ohen','leknin')),
  primary key (prispevek,hrac,druh)
);
create table bingo.komentare(
  id text primary key check (id ~ '^[a-z0-9-]{8,60}$'),
  prispevek text not null references bingo.prispevky on delete cascade,
  hrac smallint not null references bingo.hraci on delete cascade,
  slova text not null check (length(slova) between 1 and 300),
  kdy timestamptz not null default now()
);
create index on bingo.komentare(prispevek);
create table bingo.novinky(
  id bigint generated always as identity primary key,
  pro smallint not null references bingo.hraci on delete cascade,
  text text not null,
  prispevek text references bingo.prispevky on delete cascade,
  druh text not null,
  precteno boolean not null default false,
  kdy timestamptz not null default now()
);
create index on bingo.novinky(pro,id desc);
create table bingo.zarizeni(
  adresa text primary key check (adresa like 'https://%' and length(adresa) < 1000),
  hrac smallint not null references bingo.hraci on delete cascade,
  klice jsonb not null,
  kdy timestamptz not null default now()
);
alter table bingo.hraci enable row level security;
alter table bingo.fotky enable row level security;
alter table bingo.prispevky enable row level security;
alter table bingo.reakce enable row level security;
alter table bingo.komentare enable row level security;
alter table bingo.novinky enable row level security;
alter table bingo.zarizeni enable row level security;

create function bingo.otisk(kod text) returns bytea language sql immutable set search_path='' as
$$ select sha256(convert_to(regexp_replace(lower(coalesce(kod,'')),'[^a-z0-9]','','g'),'UTF8')) $$;

-- kdo volá; neplatný kód skončí chybou
create function bingo.kdo(kod text) returns bingo.hraci language plpgsql stable set search_path='' as $$
declare h bingo.hraci;
begin
  select * into h from bingo.hraci where otisk=bingo.otisk(kod);
  if h.id is null then raise exception 'neplatny kod' using errcode='28000'; end if;
  return h;
end $$;

-- 12 znaků bez podobných písmen, zhruba 59 bitů náhody
create function bingo.novy_kod() returns text language plpgsql volatile set search_path='' as $$
declare zn constant text:='abcdefghjkmnpqrstuvwxyz23456789'; o text:=''; b bytea;
begin
  for i in 1..12 loop
    loop b:=substring(sha256(convert_to(gen_random_uuid()::text,'UTF8')) from 1 for 1); exit when get_byte(b,0)<248; end loop;
    o:=o||substr(zn,get_byte(b,0)%31+1,1); if i in (4,8) then o:=o||'-'; end if;
  end loop;
  return o;
end $$;

-- výhra: dvě hotové řady se společným políčkem, nebo obě úhlopříčky
create function bingo.ma_vyhru(karta jsonb) returns boolean language sql immutable set search_path='' as $$
  with r(n,p) as (values (0,array[0,1,2,3]),(1,array[4,5,6,7]),(2,array[8,9,10,11]),(3,array[12,13,14,15]),
    (4,array[0,4,8,12]),(5,array[1,5,9,13]),(6,array[2,6,10,14]),(7,array[3,7,11,15]),(8,array[0,5,10,15]),(9,array[3,6,9,12])),
  hot as (select n,p from r where not exists(select 1 from unnest(p) q where coalesce(karta->q->>'n','')='' or (karta->q->>'v')::int<(karta->q->>'b')::int))
  select coalesce(jsonb_typeof(karta)='array',false) and exists(select 1 from hot a join hot b on a.n<b.n and (a.p && b.p or (a.n=8 and b.n=9))) $$;

create function bingo.zprava(komu smallint,t text,p text,d text) returns void language sql volatile set search_path='' as
$$ insert into bingo.novinky(pro,text,prispevek,druh) values(komu,t,p,d) $$;

create function bingo.vsem(krome smallint,t text,p text,d text) returns void language sql volatile set search_path='' as
$$ insert into bingo.novinky(pro,text,prispevek,druh) select id,t,p,d from bingo.hraci where id<>krome and prisla is not null $$;

-- karta tak, jak ji smí vidět ostatní: bez soukromých zápisků
create function bingo.verejna(karta jsonb) returns jsonb language sql immutable set search_path='' as
$$ select coalesce(jsonb_agg(jsonb_build_object('n',c->'n','u',c->'u','b',c->'b','v',c->'v','d',c->'d') order by o),'[]') from jsonb_array_elements(karta) with ordinality q(c,o) $$;

create function bingo.zkontroluj(karta jsonb) returns void language plpgsql immutable set search_path='' as $$
declare c jsonb;
begin
  if jsonb_typeof(karta)<>'array' or jsonb_array_length(karta)<>16 or length(karta::text)>400000 then raise exception 'spatna karta'; end if;
  for c in select * from jsonb_array_elements(karta) loop
    if length(coalesce(c->>'n',''))>14 or length(coalesce(c->>'u',''))>200 or (c->>'b')::int not between 1 and 999 or (c->>'v')::int not between 0 and 999 or (c->>'v') is null or (c->>'b') is null then raise exception 'spatny cil'; end if;
  end loop;
end $$;

-- jedno volání pro všechno: uloží moje změny a vrátí aktuální stav
create function public.bingo_sync(kod text, zmeny jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci; o jsonb; p bingo.prispevky; mel boolean; ma boolean; nova int; c jsonb;
begin
  h:=bingo.kdo(kod);
  perform pg_advisory_xact_lock(2027);
  if h.prisla is null then
    update bingo.hraci set prisla=now() where id=h.id;
    perform bingo.vsem(h.id,h.jmeno||' je tady!',null,'prisla');
  end if;
  if zmeny?'karta' then
    perform bingo.zkontroluj(zmeny->'karta');
    ma:=bingo.ma_vyhru(zmeny->'karta'); mel:=h.vyhrala is not null;
    update bingo.hraci set karta=zmeny->'karta', vyhrala=case when ma then coalesce(vyhrala,clock_timestamp()) end where id=h.id;
    if ma and not mel and not exists(select 1 from bingo.hraci where vyhrala is not null and id<>h.id) then
      perform bingo.vsem(h.id,h.jmeno||' vyhrála bingo!',null,'vyhra');
    end if;
  end if;
  if zmeny?'ostrov' then
    if length((zmeny->'ostrov')::text)>60000 or jsonb_typeof(zmeny->'ostrov')<>'object' then raise exception 'spatny ostrov'; end if;
    update bingo.hraci set ostrov=zmeny->'ostrov' where id=h.id;
  end if;
  for o in select * from jsonb_array_elements(coalesce(zmeny->'ops','[]')) loop
    case o->>'co'
    when 'pridat' then
      select karta->((o->>'i')::int) into c from bingo.hraci where id=h.id;
      insert into bingo.prispevky(id,hrac,cil,nazev,popis,hodnota,z,slova,foto,maly)
        values(o->>'id',h.id,(o->>'i')::int,coalesce(c->>'n',''),coalesce(c->>'u',''),(o->>'v')::int,(o->>'b')::int,coalesce(o->>'x',''),
          (select id from bingo.fotky where id=o->>'f' and hrac=h.id),coalesce((o->>'m')::boolean,false))
        on conflict(id) do nothing;
      get diagnostics nova=row_count;
      if nova=1 and (o->>'v')::int>=(o->>'b')::int then perform bingo.vsem(h.id,h.jmeno||' splnila cíl '||coalesce(c->>'n',''),o->>'id','splneno');
      elsif nova=1 and not coalesce((o->>'m')::boolean,false) then perform bingo.vsem(h.id,h.jmeno||' přidala příspěvek '||coalesce(c->>'n',''),o->>'id','prispevek'); end if;
    when 'smazat' then
      delete from bingo.fotky where hrac=h.id and id=(select foto from bingo.prispevky where id=o->>'id' and hrac=h.id);
      delete from bingo.prispevky where id=o->>'id' and hrac=h.id;
    when 'foto' then
      update bingo.prispevky set foto=(select id from bingo.fotky where id=o->>'f' and hrac=h.id) where id=o->>'id' and hrac=h.id;
    when 'reakce' then
      select * into p from bingo.prispevky where id=o->>'id';
      if p.id is not null then
        if (o->>'je')::boolean then
          insert into bingo.reakce values(p.id,h.id,o->>'druh') on conflict do nothing;
          get diagnostics nova=row_count;
          if nova=1 and p.hrac<>h.id and not exists(select 1 from bingo.novinky where pro=p.hrac and prispevek=p.id and druh='reakce'||h.id) then
            perform bingo.zprava(p.hrac,h.jmeno||' reaguje na tvůj příspěvek '||p.nazev,p.id,'reakce'||h.id); end if;
        else delete from bingo.reakce where prispevek=p.id and hrac=h.id and druh=o->>'druh'; end if;
      end if;
    when 'komentar' then
      select * into p from bingo.prispevky where id=o->>'id';
      if p.id is not null then
        insert into bingo.komentare(id,prispevek,hrac,slova) values(o->>'k',p.id,h.id,o->>'x') on conflict(id) do nothing;
        get diagnostics nova=row_count;
        if nova=1 then
          perform bingo.zprava(q.id,h.jmeno||' píše: '||left(o->>'x',80),p.id,'komentar')
            from (select p.hrac id union select hrac from bingo.komentare where prispevek=p.id) q where q.id<>h.id;
        end if;
      end if;
    when 'smazat_komentar' then delete from bingo.komentare where id=o->>'k' and hrac=h.id;
    when 'precteno' then update bingo.novinky set precteno=true where pro=h.id and id<=(o->>'id')::bigint and not precteno;
    else raise exception 'neznama zmena';
    end case;
  end loop;
  return (select jsonb_build_object(
    'ja',h.id,'spravce',h.spravce,'jmeno',h.jmeno,'karta',m.karta,'ostrov',m.ostrov,
    'vyhra',(select id from bingo.hraci where vyhrala is not null order by vyhrala limit 1),
    'hraci',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'j',jmeno,'g',bingo.verejna(karta),
        'o',jsonb_build_object('strom',ostrov->'strom','tvar',ostrov->'tvar','ryba',ostrov->'ryba','i',ostrov->'i','t',ostrov->'t')) order by prisla,id),'[]')
      from bingo.hraci where id<>h.id and prisla is not null and karta is not null and ostrov is not null),
    'pozvane',case when h.spravce then (select coalesce(jsonb_agg(jsonb_build_object('id',id,'j',jmeno,'je',prisla is not null) order by id),'[]') from bingo.hraci where id<>h.id) end,
    'nastenka',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'w',q.hrac,'i',q.cil,'n',q.nazev,'u',q.popis,'v',q.hodnota,'b',q.z,'t',floor(extract(epoch from q.kdy)*1000),'x',q.slova,'f',q.foto,'m',q.maly,
        'r',(select coalesce(jsonb_object_agg(druh,kdo),'{}') from (select druh,jsonb_agg(hrac order by hrac) kdo from bingo.reakce where prispevek=q.id group by druh) r),
        'c',(select coalesce(jsonb_agg(jsonb_build_array(hrac,slova,id) order by kdy,id),'[]') from bingo.komentare where prispevek=q.id)) order by q.kdy desc,q.id desc),'[]')
      from (select * from bingo.prispevky order by kdy desc,id desc limit 150) q),
    'novinky',(select coalesce(jsonb_agg(jsonb_build_object('n',id,'x',text,'id',prispevek,'d',druh,'r',precteno,'t',floor(extract(epoch from kdy)*1000)) order by id desc),'[]')
      from (select * from bingo.novinky where pro=h.id order by id desc limit 40) n)
  ) from bingo.hraci m where m.id=h.id);
end $$;

create function public.bingo_foto_uloz(kod text, id text, data text) returns void
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci;
begin
  h:=bingo.kdo(kod);
  if (select count(*) from bingo.fotky f where f.hrac=h.id)>=400 then raise exception 'moc fotek'; end if;
  insert into bingo.fotky(id,hrac,data) values($2,h.id,$3) on conflict do nothing;
end $$;

-- fotku ze soukromého zápisku dostane jen její majitelka
create function public.bingo_foto(kod text, id text) returns text
language plpgsql stable security definer set search_path='' as $$
declare h bingo.hraci;
begin
  h:=bingo.kdo(kod);
  return (select f.data from bingo.fotky f where f.id=$2 and (f.hrac=h.id or exists(select 1 from bingo.prispevky p where p.foto=f.id)));
end $$;

-- správkyně přidá kamarádku, nebo jí vystaví nový kód (starý přestane platit)
create function public.bingo_pozvi(kod text, jmeno text, znovu smallint default null) returns text
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci; k text:=bingo.novy_kod();
begin
  h:=bingo.kdo(kod);
  if not h.spravce then raise exception 'jen spravkyne' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(2027);
  if znovu is not null then
    update bingo.hraci set otisk=bingo.otisk(k) where id=znovu and not spravce;
    if not found then raise exception 'neznama'; end if;
    delete from bingo.zarizeni where hrac=znovu;
  else
    if (select count(*) from bingo.hraci)>=7 then raise exception 'plno'; end if;
    insert into bingo.hraci(jmeno,otisk) values(trim($2),bingo.otisk(k));
  end if;
  return k;
end $$;

-- kamarádka, která se ještě nepřihlásila, jde zase odebrat
create function public.bingo_odeber(kod text, koho smallint) returns void
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci;
begin
  h:=bingo.kdo(kod);
  if not h.spravce then raise exception 'jen spravkyne' using errcode='42501'; end if;
  delete from bingo.hraci where id=koho and prisla is null and not spravce;
end $$;

-- telefon, na který chodí upozornění; bez klíčů se odhlásí
create function public.bingo_zarizeni(kod text, adresa text, klice jsonb default null) returns void
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci;
begin
  h:=bingo.kdo(kod);
  if klice is null then delete from bingo.zarizeni z where z.adresa=$2 and z.hrac=h.id;
  else insert into bingo.zarizeni(adresa,hrac,klice) values($2,h.id,$3)
    on conflict on constraint zarizeni_pkey do update set hrac=excluded.hrac,klice=excluded.klice; end if;
end $$;

revoke all on all tables in schema bingo from public;
revoke execute on all functions in schema bingo from public;
revoke execute on function public.bingo_sync(text,jsonb),public.bingo_foto_uloz(text,text,text),public.bingo_foto(text,text),
  public.bingo_pozvi(text,text,smallint),public.bingo_odeber(text,smallint),public.bingo_zarizeni(text,text,jsonb) from public;
grant execute on function public.bingo_sync(text,jsonb),public.bingo_foto_uloz(text,text,text),public.bingo_foto(text,text),
  public.bingo_pozvi(text,text,smallint),public.bingo_odeber(text,smallint),public.bingo_zarizeni(text,text,jsonb) to anon;
