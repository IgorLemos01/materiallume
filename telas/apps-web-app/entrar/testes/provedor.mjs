import { createServer } from 'node:http';

// Apenas teste local: nunca representa validação criptográfica do Supabase real.
const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 97;
let perfil = 'direcao';
let usado = false;
let sequencia = 0;
let pedidos = [];
let revogadas = new Set();
let ultimaSaida = null;
let renovacoes = new Map();
let trocas = 0;
let falharSaida = false;
const id = '00000000-0000-4000-8000-000000000236';
const fator = '00000000-0000-4000-8000-000000000237';
const temMfa = () => perfil === 'direcao' || perfil === 'secretaria';
const usuario = () => ({ id, aud: 'authenticated', role: 'authenticated', email: 'conta@example.invalid', created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: {}, factors: temMfa() ? [{ id: fator, factor_type: 'totp', status: 'verified' }] : [] });
function sessao(aal = 'aal1', sessaoId = null) {
  const agora = Math.floor(Date.now() / 1000);
  const claims = { sub: id, aud: 'authenticated', role: 'authenticated', aal, session_id: sessaoId ?? `sessao-${++sequencia}`, iat: agora, exp: agora + 900, amr: [{ method: 'otp', timestamp: agora }] };
  const access_token = [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'), Buffer.from(JSON.stringify(claims)).toString('base64url'), 'assinatura-ficticia'].join('.');
  renovacoes.set(`refresh-${sequencia}`, claims.session_id);
  return { access_token, refresh_token: `refresh-${sequencia}`, expires_in: 900, token_type: 'bearer', user: usuario() };
}
createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Supabase-Api-Version', '2024-01-01');
  const url = new URL(req.url, `http://127.0.0.1:${porta}`);
  const partes = [];
  for await (const parte of req) partes.push(parte);
  const texto = Buffer.concat(partes).toString();
  const corpo = texto ? JSON.parse(texto) : {};
  const responder = (dados, status = 200) => { res.statusCode = status; res.end(JSON.stringify(dados)); };
  if (url.pathname === '/teste/reset') { perfil = corpo.perfil ?? 'direcao'; usado = false; pedidos = []; revogadas = new Set(); renovacoes = new Map(); ultimaSaida = null; trocas = 0; falharSaida = Boolean(corpo.falharSaida); return responder({ ok: true }); }
  if (url.pathname === '/teste/estado') return responder({ pedidos, ultimaSaida, trocas });
  if (url.pathname === '/auth/v1/recover') {
    pedidos.push({ email: corpo.email, retorno: url.searchParams.get('redirect_to') });
    return corpo.email.startsWith('ausente') ? responder({ msg: 'sem conta' }, 422) : responder({});
  }
  if (url.pathname === '/auth/v1/verify') {
    if (usado || corpo.type !== 'recovery' || corpo.token_hash !== 'token-ficticio-valido-para-recuperacao') return responder({ msg: 'vencido ou usado' }, 403);
    usado = true; return responder(sessao());
  }
  if (url.pathname === '/auth/v1/token') {
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      const sid = renovacoes.get(corpo.refresh_token);
      if (!sid || revogadas.has(sid)) return responder({ code: 'refresh_token_not_found', msg: 'sessão inexistente' }, 400);
      return responder(sessao('aal1', sid));
    }
    if (corpo.password === 'senha-errada') return responder({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    return responder(sessao(corpo.password === 'senha-aal2' ? 'aal2' : 'aal1'));
  }
  let claims;
  try { claims = JSON.parse(Buffer.from(req.headers.authorization.split(' ')[1].split('.')[1], 'base64url').toString()); } catch { /* sem sessão */ }
  if (url.pathname === '/teste/acesso') {
    // Modelo local de autorização por JWT: revogação não altera exp de token emitido.
    const agora = corpo.agora ?? Math.floor(Date.now() / 1000);
    return responder({ autorizado: Boolean(claims && claims.exp > agora), exp: claims?.exp }, claims && claims.exp > agora ? 200 : 401);
  }
  if (url.pathname === `/auth/v1/factors/${fator}/challenge`) return responder({ id: '00000000-0000-4000-8000-000000000238', expires_at: Math.floor(Date.now() / 1000) + 60 });
  if (url.pathname === `/auth/v1/factors/${fator}/verify`) {
    if (corpo.code !== '123456') return responder({ msg: 'código inválido' }, 422);
    return responder(sessao('aal2', claims?.session_id));
  }
  if (url.pathname === '/auth/v1/user') {
    if (!claims) return responder({ code: 'bad_jwt', msg: 'sem token' }, 401);
    if (req.method === 'PUT') {
      if (revogadas.has(claims.session_id)) return responder({ code: 'session_not_found', msg: 'sessão inexistente' }, 401);
      if (temMfa() && claims.aal !== 'aal2') return responder({ code: 'insufficient_aal', msg: 'MFA obrigatório' }, 401);
      trocas++;
    }
    return responder(usuario());
  }
  if (url.pathname === '/auth/v1/logout') {
    if (falharSaida) { falharSaida = false; return responder({ msg: 'falha fictícia temporária' }, 500); }
    ultimaSaida = url.searchParams.get('scope');
    for (let n = 1; n <= sequencia; n++) revogadas.add(`sessao-${n}`);
    res.statusCode = 204; return res.end();
  }
  if (url.pathname === '/rest/v1/vinculos') return responder([{ perfil, escola_id: id, rede_id: id }]);
  return responder({ msg: 'não previsto' }, 404);
}).listen(porta, '127.0.0.1');
