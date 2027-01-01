-- každá může smazat všechno o sobě; její kód tím přestane platit
create function public.bingo_smaz_me(kod text) returns void
language plpgsql volatile security definer set search_path='' as $$
declare h bingo.hraci;
begin
  h:=bingo.kdo(kod);
  perform pg_advisory_xact_lock(2027);
  delete from bingo.novinky where text like h.jmeno||' %';
  if h.spravce then
    delete from bingo.fotky where hrac=h.id;
    delete from bingo.prispevky where hrac=h.id;
    delete from bingo.reakce where hrac=h.id;
    delete from bingo.komentare where hrac=h.id;
    delete from bingo.novinky where pro=h.id;
    delete from bingo.zarizeni where hrac=h.id;
    update bingo.hraci set karta=null,ostrov=null,vyhrala=null,prisla=null where id=h.id;
  else delete from bingo.hraci where id=h.id; end if;
end $$;
revoke execute on function public.bingo_smaz_me(text) from public;
grant execute on function public.bingo_smaz_me(text) to anon;
