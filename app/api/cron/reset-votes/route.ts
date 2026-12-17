import { getDb } from '@/lib/db';
import { votes } from '@/lib/db/schema';
import { equalSecrets } from '@/lib/tokens';
export const dynamic = 'force-dynamic';

// Called by the Vercel cron in vercel.json, which sends
// `Authorization: Bearer $CRON_SECRET`. Deletes every vote so each week's
// meetup starts from zero; topics are kept.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get('authorization') ?? '';
  if (!secret || !equalSecrets(auth, `Bearer ${secret}`))
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const deleted = await getDb()
    .delete(votes)
    .returning({ topicId: votes.topicId });
  console.log('Weekly vote reset', { deleted: deleted.length });
  return Response.json(
    { ok: true, deleted: deleted.length },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
