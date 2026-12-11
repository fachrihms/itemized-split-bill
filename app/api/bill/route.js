import { redis, TTL } from '../../../lib/redis';

export async function POST(request) {
  const { items, fees, people } = await request.json();
  if (!items?.length || !people?.length) return Response.json({ error: 'Item dan nama wajib diisi' }, { status: 400 });
  const id = crypto.randomUUID();
  await redis('SET', `bill:${id}`, JSON.stringify({ items, fees, people }), 'EX', TTL);
  return Response.json({ id });
}
