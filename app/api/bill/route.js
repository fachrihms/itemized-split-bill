import { redis, TTL } from '../../../lib/redis';

export async function POST(request) {
  const { items, fees, people, picks = {} } = await request.json();
  if (!items?.length || !people?.length) return Response.json({ error: 'Item dan nama wajib diisi' }, { status: 400 });
  const id = crypto.randomUUID();
  await redis('SET', `bill:${id}`, JSON.stringify({ items, fees, people }), 'EX', TTL);
  // simpan centangan yang sudah diisi operator
  for (const person of people) {
    if (picks[person]?.length) await redis('HSET', `picks:${id}`, person, JSON.stringify(picks[person]));
  }
  await redis('EXPIRE', `picks:${id}`, TTL);
  return Response.json({ id });
}
