// Rozešle do telefonů novinky, které ještě neodešly. Nepřijímá žádná data a nic soukromého nevrací,
// takže ji může zavolat kdokoli: nanejvýš tím pošle dřív to, co by stejně odešlo.
// Dvojici klíčů si vytvoří sama při prvním spuštění; soukromý nikdy neopustí databázi.
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });

async function klice() {
  const nacti = async () => Object.fromEntries((await sql`select klic,hodnota from bingo.tajne where klic in ('vapid_v','vapid_s')`).map((r) => [r.klic, r.hodnota]));
  let k = await nacti();
  if (!k.vapid_v || !k.vapid_s) {
    const n = webpush.generateVAPIDKeys();
    await sql.begin(async (t) => {
      await t`select pg_advisory_xact_lock(2028)`;
      const [{ je }] = await t`select exists(select 1 from bingo.tajne where klic='vapid_v') je`;
      if (!je) await t`insert into bingo.tajne values('vapid_v',${n.publicKey}),('vapid_s',${n.privateKey})`;
    });
    k = await nacti();
  }
  return k;
}

Deno.serve(async () => {
  const k = await klice();
  const nove = await sql`update bingo.novinky set poslano=true where not poslano returning id,pro,text,prispevek,kdy`;
  const cerstve = nove.filter((n) => Date.now() - new Date(n.kdy).getTime() < 6 * 36e5);
  let ok = 0, chyb = 0;
  if (cerstve.length) {
    webpush.setVapidDetails("https://charvalina-beep.github.io", k.vapid_v, k.vapid_s);
    const tel = await sql`select adresa,hrac,klice from bingo.zarizeni where hrac in ${sql([...new Set(cerstve.map((n) => n.pro))])}`;
    await Promise.all(cerstve.flatMap((n) => tel.filter((t) => t.hrac === n.pro).map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.adresa, keys: t.klice }, JSON.stringify({ x: n.text, id: n.prispevek, n: String(n.id) }), { TTL: 86400, urgency: "high", timeout: 8000 });
        ok++;
      } catch (e) {
        chyb++;
        const s = (e as { statusCode?: number }).statusCode;
        if (s === 404 || s === 410) await sql`delete from bingo.zarizeni where adresa=${t.adresa}`;
        else console.error("neodeslano", s, String(e).slice(0, 200));
      }
    })));
  }
  return Response.json({ verejny: k.vapid_v, ok, chyb });
});
