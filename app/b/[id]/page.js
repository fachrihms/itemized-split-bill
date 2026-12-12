'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ThemeToggle from '../../ThemeToggle';

const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');

export default function Bill() {
  const { id } = useParams();
  const [bill, setBill] = useState(null);
  const [me, setMe] = useState('');
  const [mine, setMine] = useState([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/bill/${id}`);
    const out = await res.json();
    if (res.ok) setBill(out); else setMsg(out.error);
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  if (!bill) return <main>{msg || 'Memuat…'}</main>;
  const { items, fees, people, picks } = bill;

  const portions = items.flatMap((it, i) => Array.from({ length: it.qty }, (_, n) => ({
    id: `${i}-${n}`,
    label: it.name + (it.qty > 1 ? ` (${n + 1}/${it.qty})` : ''),
    price: it.total / it.qty
  })));
  const sub = items.reduce((s, it) => s + it.total, 0);
  const factor = sub ? 1 + (fees.tax + fees.service - Math.abs(fees.discount)) / sub : 1;
  const takers = pid => people.filter(p => picks[p]?.includes(pid));
  const owed = who => portions.reduce((s, p) =>
    picks[who]?.includes(p.id) ? s + p.price / takers(p.id).length : s, 0) * factor;

  async function submit() {
    const res = await fetch(`/api/bill/${id}`, { method: 'PUT', body: JSON.stringify({ person: me, ids: mine }) });
    setMsg(res.ok ? 'Tersimpan.' : 'Gagal nyimpan, coba lagi.');
    load();
  }

  return (
    <main>
      <ThemeToggle />
      <h1>Kamu siapa?</h1>
      <section>
        <select value={me} onChange={e => { setMe(e.target.value); setMine(picks[e.target.value] || []); setMsg(''); }}>
          <option value="">Pilih namamu</option>
          {people.map(p => <option key={p}>{p}</option>)}
        </select>
      </section>
      {me && (
        <section>
          <h2>Centang punyamu</h2>
          {portions.map(p => (
            <label className="item" key={p.id}>
              <input type="checkbox" checked={mine.includes(p.id)}
                onChange={() => { setMine(mine.includes(p.id) ? mine.filter(x => x !== p.id) : [...mine, p.id]); setMsg(''); }} />
              <span className="grow">{p.label}<br /><small>{takers(p.id).join(', ')}</small></span>
              <span>{rp(p.price)}</span>
            </label>
          ))}
          <button className="primary" onClick={submit}>Submit pesananku</button> <small>{msg}</small>
        </section>
      )}
      <section className="mint">
        <h2>Tagihan</h2>
        {people.map(p => (
          <div className="row" key={p}><span className="grow">{p}</span><strong>{picks[p] ? rp(owed(p)) : 'Belum isi'}</strong></div>
        ))}
      </section>
    </main>
  );
}
