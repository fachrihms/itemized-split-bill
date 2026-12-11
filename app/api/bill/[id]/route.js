import { redis, TTL } from '../../../../lib/redis';

const notFound = () => Response.json({ error: 'Link nggak ketemu atau kedaluwarsa' }, { status: 404 });

export async function GET(_, { params }) {
  const { id } = await params;
  const bill = await redis('GET', `bill:${id}`);
  if (!bill) return notFound();
  const flat = await redis('HGETALL', `picks:${id}`); // [nama, json, nama, json]
  const picks = {};
  for (let i = 0; i < flat.length; i += 2) picks[flat[i]] = JSON.parse(flat[i + 1]);
  return Response.json({ ...JSON.parse(bill), picks });
}

export async function PUT(request, { params }) {
  const { id } = await params;
  const bill = await redis('GET', `bill:${id}`);
  if (!bill) return notFound();
  const { person, ids } = await request.json();
  if (!JSON.parse(bill).people.includes(person) || !Array.isArray(ids))
    return Response.json({ error: 'Data nggak valid' }, { status: 400 });
  // tiap orang punya field sendiri, jadi submit barengan nggak saling timpa
  await redis('HSET', `picks:${id}`, person, JSON.stringify(ids));
  await redis('EXPIRE', `picks:${id}`, TTL);
  return Response.json({ ok: true });
}
