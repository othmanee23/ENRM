import { getCloudflareContext } from '@opennextjs/cloudflare';
import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '../../../lib/supabase/public';

const CONTACT_RECIPIENT = 'Nizarafifi1551@gmail.com';
const CONTACT_SENDER = 'contact@enrm.ma';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EmailBinding = {
  send(message: {
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
  }): Promise<unknown>;
};

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Requête refusée.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 12_000) {
      return NextResponse.json({ error: 'Le formulaire est trop volumineux.' }, { status: 413 });
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Formulaire invalide.' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Formulaire invalide.' }, { status: 400 });
  }

  // Quietly accept bot submissions without sending email.
  if (typeof body.website === 'string' && body.website.trim()) {
    return NextResponse.json({ ok: true });
  }

  const name =
    typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (
    !name ||
    name.length > 120 ||
    !EMAIL_PATTERN.test(email) ||
    email.length > 254 ||
    phone.length > 30 ||
    !message ||
    message.length > 4000 ||
    body.consent !== 'on'
  ) {
    return NextResponse.json(
      { error: 'Vérifiez les champs obligatoires du formulaire.' },
      { status: 400 },
    );
  }

  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Le formulaire est temporairement indisponible.' },
      { status: 503 },
    );
  }
  const { error: saveError } = await supabase.rpc('submit_enrm_contact', {
    p_name: name,
    p_email: email,
    p_phone: phone,
    p_message: message,
    p_consent: true,
  });
  if (saveError) {
    console.error('[contact-save-failed]', saveError.code);
    return NextResponse.json(
      { error: 'Enregistrement impossible. Réessayez plus tard.' },
      { status: 503 },
    );
  }

  // Email is an additional notification after the message has been stored.
  try {
    const { env } = await getCloudflareContext({ async: true });
    const cloudflareEnv = env as typeof env & { EMAIL?: EmailBinding };
    if (!cloudflareEnv.EMAIL) {
      return NextResponse.json({ ok: true });
    }

    await cloudflareEnv.EMAIL.send({
      from: CONTACT_SENDER,
      to: CONTACT_RECIPIENT,
      replyTo: email,
      subject: `Message du site ENRM — ${name}`,
      text: `Nom : ${name}\nE-mail : ${email}\nTéléphone : ${phone || 'Non renseigné'}\n\nMessage :\n${message}`,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const errorCode =
      error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code
        : 'UNKNOWN';
    console.error('[contact-email-send-failed]', errorCode);
  }
  return NextResponse.json({ ok: true });
}
