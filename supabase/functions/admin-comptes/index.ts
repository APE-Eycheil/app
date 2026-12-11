// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN-COMPTES — actions d'administration qui exigent la clé secrète (cahier §5.12) :
// créer un compte validé, poser un mot de passe provisoire, supprimer un compte.
// L'appelant doit être admin validé (is_admin() vérifié avec SON jeton). Carte : supabase/CLAUDE.md.
// ═══════════════════════════════════════════════════════════════════════════════
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const URL = Deno.env.get('SUPABASE_URL')!;
// Nouvelles clés si présentes, sinon les anciennes (fin de vie annoncée par Supabase).
const PUBLIC_KEY = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_ANON_KEY')!;
const SECRET_KEY = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const MIN_PASSWORD = 8;

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// Erreur métier : message en français renvoyé tel quel à la page.
class Refusal extends Error {}

function checkPassword(password: unknown) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new Refusal(`Mot de passe trop court (${MIN_PASSWORD} caractères minimum).`);
  }
}

async function firstnameOf(admin: ReturnType<typeof createClient>, id: string) {
  const { data } = await admin.from('profiles').select('firstname').eq('id', id).maybeSingle();
  if (!data) throw new Refusal('Compte introuvable.');
  return data.firstname as string;
}

async function audit(admin: ReturnType<typeof createClient>, actorId: string, action: string, targetId: string | null, details: Record<string, unknown>) {
  const { error } = await admin.from('audit_log').insert({ actor_id: actorId, action, target_id: targetId, details });
  if (error) console.error('journal', error.message);
}

async function handle(req: Request) {
  const authorization = req.headers.get('Authorization') ?? '';
  const caller = createClient(URL, PUBLIC_KEY, { global: { headers: { Authorization: authorization } } });
  const { data: { user } } = await caller.auth.getUser(authorization.replace('Bearer ', ''));
  const { data: isAdmin } = await caller.rpc('is_admin');
  if (!user || isAdmin !== true) return reply(403, { error: 'Réservé aux administrateurs.' });

  const admin = createClient(URL, SECRET_KEY, { auth: { persistSession: false } });
  const body = await req.json();

  if (body.action === 'creer') {
    const firstname = String(body.firstname ?? '').trim().slice(0, 40);
    const email = String(body.email ?? '').trim();
    if (!firstname || !email) throw new Refusal('Prénom et e-mail obligatoires.');
    checkPassword(body.password);
    // Ticket : le trigger d'inscription saute le code et crée le profil validé, puis consomme le ticket (0006).
    const ticket = email.toLowerCase();
    await admin.from('admin_account_tickets').delete().eq('email', ticket);
    const { error: ticketError } = await admin.from('admin_account_tickets').insert({ email: ticket });
    if (ticketError) throw new Error('ticket : ' + ticketError.message);
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: { firstname }
    });
    // Ticket inutilisé si la création a échoué : jamais laissé en place.
    await admin.from('admin_account_tickets').delete().eq('email', ticket);
    if (error) throw new Refusal(error.code === 'email_exists' ? 'Cet e-mail a déjà un compte.' : 'Création impossible : ' + error.message);
    await audit(admin, user.id, 'compte_cree', data.user.id, { prenom: firstname });
    return reply(200, { id: data.user.id });
  }

  if (body.action === 'mot_de_passe') {
    checkPassword(body.password);
    const firstname = await firstnameOf(admin, body.id);
    const { error } = await admin.auth.admin.updateUserById(body.id, { password: body.password });
    if (error) throw new Refusal('Changement impossible : ' + error.message);
    // Le compte devra choisir son propre mot de passe à la prochaine connexion.
    await admin.from('profiles').update({ must_change_password: true }).eq('id', body.id);
    await audit(admin, user.id, 'mot_de_passe_provisoire', body.id, { prenom: firstname });
    return reply(200, {});
  }

  if (body.action === 'supprimer') {
    if (body.id === user.id) throw new Refusal('Impossible de supprimer son propre compte.');
    const firstname = await firstnameOf(admin, body.id);
    const { error } = await admin.auth.admin.deleteUser(body.id);
    if (error) throw new Refusal('Suppression impossible : ' + error.message);
    await audit(admin, user.id, 'compte_supprime', body.id, { prenom: firstname });
    return reply(200, {});
  }

  throw new Refusal('Action inconnue.');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof Refusal) return reply(400, { error: e.message });
    console.error(e);
    return reply(500, { error: 'Erreur du serveur, réessaie plus tard.' });
  }
});
