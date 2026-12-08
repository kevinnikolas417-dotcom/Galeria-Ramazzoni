import { HttpError } from './http.js';
import { UpstreamError } from './gotrue.js';
import { shortHash } from './log.js';
import { parseBody, requireUuid } from './validate.js';

// Fase 6 — fluxo de revisão, publicação e arquivamento.
// Tudo é RPC com o token do usuário: autorização (admin/staff + aal2), transação e auditoria ficam no banco.
// A publicação reconstrói a projeção pública (public_catalog/public_gallery) na mesma transação.

const PROBLEM = /^[a-z_]{3,40}(:[a-z0-9-]{1,60})?$/;

function dataError(e) {
  if (!(e instanceof UpstreamError)) return e;
  if (e.status === 0 || e.status >= 500) return new HttpError(502, 'upstream_unavailable');
  if (e.status === 429) return new HttpError(429, 'rate_limited');
  if (e.status === 401) return new HttpError(401, 'session_expired');
  if (e.status === 403 || e.code === '42501') return new HttpError(403, 'forbidden');
  if (e.code === 'P0002') return new HttpError(404, 'not_found');
  if (e.code === '23514') {
    // Só repassa códigos de validação no formato esperado (nada de texto interno do banco).
    const problems = String(e.detail ?? '').split(',').map((s) => s.trim()).filter((s) => PROBLEM.test(s)).slice(0, 30);
    return new HttpError(422, 'publish_validation_failed', problems);
  }
  if (e.code === '22023') {
    const m = /^(product_archived|revision_superseded|invalid_state)/.exec(e.msg ?? '');
    return new HttpError(409, m ? m[1] : 'invalid_state');
  }
  return new HttpError(502, 'upstream_unavailable');
}

export function registerPublicationRoutes({ route, gotrue, ok, log, rl, config }) {
  const def = (method, path, auth, fn) => route(method, path, {
    auth, body: true,
    handler: async (ctx) => {
      try {
        return await fn(ctx);
      } catch (e) {
        throw dataError(e);
      }
    },
  });
  const audit = (event, ctx, extra = {}) => log(event, { uid: shortHash(ctx.session.userId), ...extra });
  const limit = (ctx) => {
    const r = rl.hit(`publish:${ctx.session.userId}`, config.limits.publishPerUser, config.limits.windowMs);
    if (!r.ok) throw Object.assign(new HttpError(429, 'rate_limited'), { retryAfterSec: r.retryAfterSec });
  };
  const call = async (ctx, fn, args) => {
    parseBody(ctx.body, {});
    limit(ctx);
    await gotrue.rpc(ctx.session.accessToken, fn, args);
  };

  def('POST', '/api/admin/revisions/:id/submit', 'staff', async (ctx) => {
    const id = requireUuid(ctx.params.id);
    await call(ctx, 'submit_revision_for_review', { p_revision_id: id });
    audit('revision_submitted', ctx, { revision: id });
    return ok(200, {});
  });

  route('POST', '/api/admin/revisions/:id/return', {
    auth: 'staff', role: 'admin', body: true,
    handler: async (ctx) => {
      try {
        const id = requireUuid(ctx.params.id);
        await call(ctx, 'return_revision_to_draft', { p_revision_id: id });
        audit('revision_returned', ctx, { revision: id });
        return ok(200, {});
      } catch (e) { throw dataError(e); }
    },
  });

  route('POST', '/api/admin/revisions/:id/publish', {
    auth: 'staff', role: 'admin', body: true,
    handler: async (ctx) => {
      try {
        const id = requireUuid(ctx.params.id);
        await call(ctx, 'publish_revision', { p_revision_id: id });
        audit('revision_published', ctx, { revision: id });
        return ok(200, {});
      } catch (e) { throw dataError(e); }
    },
  });

  route('POST', '/api/admin/products/:id/archive', {
    auth: 'staff', role: 'admin', body: true,
    handler: async (ctx) => {
      try {
        const id = requireUuid(ctx.params.id);
        await call(ctx, 'archive_product', { p_product_id: id });
        audit('product_archived', ctx, { product: id });
        return ok(200, {});
      } catch (e) { throw dataError(e); }
    },
  });
}
