// Reusable stateful Playwright QA harness with synthetic isolated accounts, CAS cloud simulation,
// Storage signed PNG synthesis, Edge function stubs, and persisted resume/reset state.
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { getPersona } from './personas.mjs';

export const QA_BASE = process.env.TF_QA_BASE ?? 'http://127.0.0.1:4173';
const STATE_DIR = 'artifacts/qa-lab/state';
const AUTH_STORAGE_KEY = 'sb-kdjfabewdldvcrharzzp-auth-token';

// Tiny valid 1x1 dark monochrome PNG for signed body-photo stubs (zero real photos)
const SYNTHETIC_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAADklEQVQI12NgGAVDFAAABAgAAW2uK8EAAAAASUVORK5CYII=',
  'base64'
);

function makeJwt(userId, email) {
  const now = Math.floor(Date.now() / 1000);
  const enc = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({
    sub: userId,
    email,
    aud: 'authenticated',
    role: 'authenticated',
    iat: now,
    exp: now + 36000,
  })}.qa-test-signature`;
}

function sha256Hex(token) {
  return createHash('sha256').update(token).digest('hex');
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,prefer,x-client-info',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
};

export async function createCloudStore(personaId, { reset = false } = {}) {
  await mkdir(STATE_DIR, { recursive: true });
  const statePath = `${STATE_DIR}/${personaId}.json`;
  const persona = getPersona(personaId);

  if (reset) {
    await rm(statePath, { force: true });
  } else {
    try {
      const saved = JSON.parse(await readFile(statePath, 'utf8'));
      return { persona, store: saved, statePath };
    } catch {
      // Seed fresh state from persona definition
    }
  }

  const offers = new Map();
  for (const off of persona.trainerOffers ?? []) {
    offers.set(sha256Hex(off.token), {
      id: `offer-${offers.size + 1}`,
      token: off.token,
      plan: structuredClone(off.plan),
      recipient_email: persona.email,
      expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      revoked_at: null,
    });
  }

  const store = {
    diary: persona.diary ? structuredClone(persona.diary) : null,
    revision: persona.diary ? 1 : 0,
    trainerPlans: structuredClone(persona.trainerPlans ?? []),
    trainerOffers: [...offers.entries()],
    shares: [],
    assessmentRequests: structuredClone(persona.assessmentRequests ?? []),
    storageObjects: {},
    writes: 0,
  };

  await writeFile(statePath, JSON.stringify(store, null, 2));
  return { persona, store, statePath };
}

export async function saveCloudStore(statePath, store) {
  await writeFile(statePath, JSON.stringify(store, null, 2));
}

export async function launchQaBrowser({ headed = false } = {}) {
  const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge';
  return chromium.launch({
    headless: !headed,
    ...(channel ? { channel } : {}),
  });
}

export async function openPersonaContext(browser, personaId, options = {}) {
  const {
    reset = false,
    viewport = { width: 390, height: 844 },
    colorScheme = 'light',
    sharedState = null,
    offline = false,
  } = options;

  const { persona, store, statePath } = sharedState ?? (await createCloudStore(personaId, { reset }));
  const user = {
    id: persona.userId,
    email: persona.email,
    app_metadata: { provider: 'google', providers: ['google'] },
    user_metadata: { full_name: persona.label },
    aud: 'authenticated',
    role: 'authenticated',
    created_at: '2026-01-01T00:00:00.000Z',
  };
  const session = {
    access_token: makeJwt(persona.userId, persona.email),
    token_type: 'bearer',
    expires_in: 36000,
    expires_at: Math.floor(Date.now() / 1000) + 36000,
    refresh_token: 'qa-fake-refresh-only',
    user,
  };

  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme });
  await context.addInitScript(
    ({ key, sess }) => {
      localStorage.setItem(key, JSON.stringify(sess));
    },
    { key: AUTH_STORAGE_KEY, sess: session }
  );

  let isOffline = offline;
  let forceCloudError = false;
  const stats = {
    pageErrors: [],
    consoleErrors: [],
    networkErrors: [],
  };

  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    const isSupabase = url.includes('supabase.co');
    if (!isSupabase) {
      await route.continue();
      return;
    }
    if (isOffline) {
      await route.abort('internetdisconnected');
      return;
    }
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const json = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });

    if (url.includes('/auth/v1/')) {
      if (url.includes('/logout')) {
        await json(204, {});
        return;
      }
      await json(200, user);
      return;
    }

    if (url.includes('/storage/v1/object/sign/')) {
      const match = url.match(/\/storage\/v1\/object\/sign\/([^?]+)/);
      const pathPart = match ? match[1] : 'body-photos/fake.png';
      await json(200, {
        signedURL: `/storage/v1/object/public/${pathPart}?token=qa-signed`,
      });
      return;
    }

    if (url.includes('/storage/v1/object/')) {
      if (req.method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'image/png', headers: CORS, body: SYNTHETIC_PNG });
        return;
      }
      if (req.method() === 'POST' || req.method() === 'PUT') {
        store.storageObjects[url.split('?')[0]] = 'uploaded';
        await json(200, { Key: 'uploaded' });
        return;
      }
      if (req.method() === 'DELETE') {
        await json(200, []);
        return;
      }
    }

    if (url.includes('/functions/v1/training-share')) {
      const body = req.postDataJSON() ?? {};
      const hash = body.token ? sha256Hex(body.token) : '';
      const share = store.shares.find((s) => s.token_hash === hash && !s.revoked_at);
      if (!share) {
        await json(404, { error: 'Este link expirou ou foi revogado.' });
        return;
      }
      if (body.action === 'edit' && body.plan) {
        if (share.permission !== 'editor') {
          await json(403, { error: 'Sem permissão para editar.' });
          return;
        }
        store.diary.plan = body.plan;
        store.revision += 1;
        await saveCloudStore(statePath, store);
      }
      const photoUrls = {};
      if (share.include_photos && share.include_measurements) {
        for (const m of store.diary?.measurements ?? []) {
          for (const p of m.photoPaths ?? []) {
            photoUrls[p] = `${QA_BASE}/icon-192.png`;
          }
        }
      }
      await json(200, {
        permission: share.permission,
        plan: store.diary?.plan,
        revision: store.revision,
        sessions: share.include_sessions ? store.diary?.sessions ?? [] : [],
        measurements: share.include_measurements ? store.diary?.measurements ?? [] : [],
        progress: share.include_sessions ? store.diary?.progress ?? {} : null,
        photoUrls,
        allowEdit: share.permission === 'editor',
      });
      return;
    }

    if (url.includes('/functions/v1/training-offer')) {
      const body = req.postDataJSON() ?? {};
      const hash = body.token ? sha256Hex(body.token) : '';
      const entry = store.trainerOffers.find(([h]) => h === hash)?.[1];
      if (!entry || entry.revoked_at) {
        await json(404, { error: 'Convite expirado ou revogado.' });
        return;
      }
      await json(200, {
        plan: entry.plan,
        restricted: Boolean(entry.recipient_email),
        expiresAt: entry.expires_at,
      });
      return;
    }

    if (url.includes('/functions/v1/training-assessment')) {
      const body = req.postDataJSON() ?? {};
      if (body.action === 'submit') {
        const reqItem = store.assessmentRequests.find((r) => r.id === body.requestId || r.token_hash === sha256Hex(body.token ?? ''));
        if (!reqItem) {
          await json(404, { error: 'Avaliação não encontrada.' });
          return;
        }
        reqItem.status = 'submitted';
        reqItem.submitted_at = new Date().toISOString();
        reqItem.profile = body.profile;
        await saveCloudStore(statePath, store);
        await json(200, { ok: true, submittedAt: reqItem.submitted_at });
        return;
      }
      await json(200, {
        studentName: 'Aluno Avaliado QA',
        expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        submitted: false,
      });
      return;
    }

    if (forceCloudError) {
      await json(503, { message: 'Falha simulada na nuvem.' });
      return;
    }

    if (url.includes('/rest/v1/treino_diary')) {
      const method = req.method();
      if (method === 'GET') {
        await json(200, store.diary ? { revision: store.revision, diary: store.diary } : null);
        return;
      }
      const body = req.postDataJSON();
      const revFilter = url.match(/revision=eq\.(\d+)/);
      if (method === 'PATCH' && revFilter && Number(revFilter[1]) !== store.revision) {
        await json(409, { message: 'Conflito de revisão.' });
        return;
      }
      if (body?.diary) {
        store.diary = body.diary;
        store.revision = Number(body.revision ?? store.revision + 1);
        store.writes += 1;
        await saveCloudStore(statePath, store);
      }
      await json(method === 'POST' ? 201 : 200, { revision: store.revision });
      return;
    }

    if (url.includes('/rest/v1/trainer_plans')) {
      const method = req.method();
      if (method === 'GET') {
        await json(200, store.trainerPlans);
        return;
      }
      if (method === 'POST') {
        const body = req.postDataJSON();
        const created = {
          id: `00000000-0000-4000-9000-${String(store.trainerPlans.length + 3001).padStart(12, '0')}`,
          coach_id: persona.userId,
          student_name: body.student_name,
          student_email: body.student_email ?? null,
          plan: body.plan,
          revision: 1,
          updated_at: new Date().toISOString(),
        };
        store.trainerPlans.unshift(created);
        await saveCloudStore(statePath, store);
        await json(201, created);
        return;
      }
      if (method === 'PATCH') {
        const idMatch = url.match(/id=eq\.([^&]+)/);
        const body = req.postDataJSON();
        const target = store.trainerPlans.find((p) => p.id === idMatch?.[1]);
        if (!target) {
          await json(200, null);
          return;
        }
        Object.assign(target, {
          plan: body.plan ?? target.plan,
          student_name: body.student_name ?? target.student_name,
          student_email: body.student_email !== undefined ? body.student_email : target.student_email,
          revision: target.revision + 1,
          updated_at: new Date().toISOString(),
        });
        await saveCloudStore(statePath, store);
        await json(200, target);
        return;
      }
      if (method === 'DELETE') {
        const idMatch = url.match(/id=eq\.([^&]+)/);
        const idx = store.trainerPlans.findIndex((p) => p.id === idMatch?.[1]);
        if (idx >= 0) {
          const [removed] = store.trainerPlans.splice(idx, 1);
          await saveCloudStore(statePath, store);
          await json(200, { id: removed.id });
        } else {
          await json(200, null);
        }
        return;
      }
    }

    if (url.includes('/rest/v1/trainer_plan_offers')) {
      const method = req.method();
      if (method === 'GET') {
        await json(
          200,
          store.trainerOffers.map(([, o]) => ({
            id: o.id,
            trainer_plan_id: o.trainer_plan_id ?? '',
            recipient_email: o.recipient_email,
            expires_at: o.expires_at,
            revoked_at: o.revoked_at,
            created_at: new Date().toISOString(),
          }))
        );
        return;
      }
      if (method === 'POST') {
        const body = req.postDataJSON();
        const planRec = store.trainerPlans.find((p) => p.id === body.trainer_plan_id);
        const offer = {
          id: `offer-${store.trainerOffers.length + 1}`,
          trainer_plan_id: body.trainer_plan_id,
          recipient_email: body.recipient_email ?? null,
          expires_at: body.expires_at,
          revoked_at: null,
          plan: planRec?.plan,
        };
        store.trainerOffers.unshift([body.token_hash, offer]);
        await saveCloudStore(statePath, store);
        await json(201, offer);
        return;
      }
      if (method === 'PATCH') {
        const idMatch = url.match(/id=eq\.([^&]+)/);
        const entry = store.trainerOffers.find(([, o]) => o.id === idMatch?.[1]);
        if (entry) {
          entry[1].revoked_at = new Date().toISOString();
          await saveCloudStore(statePath, store);
        }
        await json(200, {});
        return;
      }
    }

    if (url.includes('/rest/v1/trainer_assessment_requests')) {
      if (req.method() === 'GET') {
        await json(200, store.assessmentRequests);
        return;
      }
      const body = req.postDataJSON();
      if (req.method() === 'POST') {
        const item = {
          id: `00000000-0000-4000-9000-${String(store.assessmentRequests.length + 4001).padStart(12, '0')}`,
          coach_id: persona.userId,
          student_name: body.student_name ?? 'Novo Aluno',
          status: 'pending',
          created_at: new Date().toISOString(),
          expires_at: body.expires_at,
          token_hash: body.token_hash,
          trainer_plan_id: body.trainer_plan_id ?? null,
        };
        store.assessmentRequests.unshift(item);
        await saveCloudStore(statePath, store);
        await json(201, item);
        return;
      }
      await json(200, {});
      return;
    }

    if (url.includes('/rest/v1/training_shares')) {
      if (req.method() === 'GET') {
        await json(200, store.shares);
        return;
      }
      if (req.method() === 'POST') {
        const body = req.postDataJSON();
        const share = {
          id: `share-${store.shares.length + 1}`,
          ...body,
          revoked_at: null,
          created_at: new Date().toISOString(),
        };
        store.shares.unshift(share);
        await saveCloudStore(statePath, store);
        await json(201, share);
        return;
      }
      if (req.method() === 'PATCH') {
        const idMatch = url.match(/id=eq\.([^&]+)/);
        const s = store.shares.find((x) => x.id === idMatch?.[1]);
        if (s) {
          s.revoked_at = new Date().toISOString();
          await saveCloudStore(statePath, store);
        }
        await json(200, { id: idMatch?.[1] });
        return;
      }
    }

    await json(200, []);
  });

  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (err) => stats.pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') stats.consoleErrors.push(msg.text());
  });

  return {
    persona,
    store,
    statePath,
    context,
    page,
    stats,
    setOffline: async (nextOffline) => {
      isOffline = nextOffline;
      await context.setOffline(nextOffline);
    },
    setForceCloudError: (flag) => {
      forceCloudError = flag;
    },
  };
}

export async function checkLayoutIntegrity(page, label = '') {
  const result = await page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    const brokenImages = [...document.querySelectorAll('img')]
      .filter((img) => img.complete && img.currentSrc && img.naturalWidth === 0)
      .map((img) => img.getAttribute('src') || 'unknown');
    const undersizedButtons = [...document.querySelectorAll('button, [role="button"]')]
      .filter((btn) => {
        const rect = btn.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.height < 28 && rect.width < 28;
      })
      .map((btn) => btn.getAttribute('aria-label') || btn.textContent?.trim() || 'btn');
    return {
      overflowX,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      brokenImages,
      undersizedButtons: undersizedButtons.slice(0, 10),
    };
  });
  return { label, ...result };
}
