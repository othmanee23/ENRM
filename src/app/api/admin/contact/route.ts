import { NextResponse } from 'next/server';
import { getAdminAuthStatus } from '../../../../lib/supabase/auth';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

async function authorizedClient() {
  if ((await getAdminAuthStatus()) !== 'admin') return null;
  return createSupabaseServerClient();
}

export async function GET(request: Request) {
  const supabase = await authorizedClient();
  if (!supabase) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403, headers });
  const page = Number(new URL(request.url).searchParams.get('page') || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
    return NextResponse.json({ error: 'Page invalide.' }, { status: 400, headers });
  const { data, count, error } = await supabase
    .from('contact_submissions')
    .select('id,name,email,phone,message,created_at,read_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * 25, page * 25 - 1);
  if (error)
    return NextResponse.json(
      { error: 'Boîte de réception indisponible.' },
      { status: 503, headers },
    );
  return NextResponse.json({ submissions: data, total: count ?? 0 }, { headers });
}

export async function PATCH(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Requête refusée.' }, { status: 403, headers });
  const supabase = await authorizedClient();
  if (!supabase) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403, headers });
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.id !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id) ||
    typeof body.read !== 'boolean'
  )
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400, headers });
  const { data, error } = await supabase
    .from('contact_submissions')
    .update({ read_at: body.read ? new Date().toISOString() : null })
    .eq('id', body.id)
    .select('id,read_at')
    .maybeSingle();
  if (error || !data)
    return NextResponse.json({ error: 'Modification impossible.' }, { status: 503, headers });
  return NextResponse.json(data, { headers });
}
