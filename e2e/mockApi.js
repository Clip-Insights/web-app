import { expect } from '@playwright/test';

export const API_ORIGIN = 'https://api.e2e.invalid';
export const MB = 1024 * 1024;
export const UNFILED_FOLDER_ID = '00000000-0000-0000-0000-000000000000';

export const USER_ID = '00000000-0000-4000-8000-0000000000a1';
export const LECTURES_FOLDER_ID = '00000000-0000-4000-8000-0000000000f1';
export const RESEARCH_FOLDER_ID = '00000000-0000-4000-8000-0000000000f2';
export const INITIAL_FILE_1_ID = '00000000-0000-4000-8000-0000000000e1';
export const INITIAL_FILE_2_ID = '00000000-0000-4000-8000-0000000000e2';

export const K1_STORAGE_LIMIT_429 = {
  code: 'limit_exceeded',
  reason: 'storage_limit',
  message: 'You have used your 100 MB of storage. Delete some files or upgrade your plan.',
  cta: 'upgrade',
};

function base64Url(value) {
  return Buffer.from(JSON.stringify(value))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function createSyntheticJwt(overrides = {}) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    user_id: USER_ID,
    exp: 4070908800, // 2099-01-01T00:00:00Z
    ...overrides,
  };
  return `${base64Url(header)}.${base64Url(payload)}.e2e-signature`;
}

/**
 * Generates a syntactically valid 1-page PDF 1.4 buffer with exact xref byte
 * offsets so pdfjs-dist renders thumbnails and previews cleanly offline.
 */
export function createSyntheticPdfBuffer(targetBytes = 4096) {
  const chunks = [];
  const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  chunks.push(Buffer.from(header, 'latin1'));

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n',
  ];

  // Put any extra size inside object 4's PDF comment stream so offsets stay exact.
  const overheadEstimate = 500;
  const padLength = Math.max(0, targetBytes - overheadEstimate);
  const streamContent = padLength > 0 ? `% ${'a'.repeat(padLength)}\n` : '';
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'latin1')} >>\nstream\n${streamContent}endstream\nendobj\n`,
  );

  const offsets = [0];
  let cursor = chunks[0].length;
  for (const obj of objects) {
    offsets.push(cursor);
    const buf = Buffer.from(obj, 'latin1');
    chunks.push(buf);
    cursor += buf.length;
  }

  const xrefOffset = cursor;
  const xrefLines = [
    'xref',
    `0 ${offsets.length}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${offsets.length} /Root 1 0 R >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF\n',
  ];
  chunks.push(Buffer.from(xrefLines.join('\n'), 'latin1'));

  return Buffer.concat(chunks);
}

const DEFAULT_PDF_BYTES = createSyntheticPdfBuffer(4096);

function parseMultipartUpload(contentType, bodyBuffer) {
  const match = /boundary=([^;\s]+)/i.exec(contentType || '');
  if (!match || !bodyBuffer) return { filename: 'upload.pdf', fileSize: 1024, folderId: null };

  const boundary = match[1].replace(/^"|"$/g, '');
  const delimiter = Buffer.from(`--${boundary}`, 'latin1');
  const headerSep = Buffer.from('\r\n\r\n', 'latin1');

  let filename = 'upload.pdf';
  let fileSize = 1024;
  let folderId = null;

  let start = bodyBuffer.indexOf(delimiter);
  while (start !== -1) {
    const partStart = start + delimiter.length;
    if (bodyBuffer.slice(partStart, partStart + 2).toString('latin1') === '--') break;

    const next = bodyBuffer.indexOf(delimiter, partStart);
    if (next === -1) break;

    const headerEnd = bodyBuffer.indexOf(headerSep, partStart);
    if (headerEnd !== -1 && headerEnd < next) {
      const headersText = bodyBuffer.slice(partStart, headerEnd).toString('utf8');
      // Multipart bodies end with CRLF before the next boundary delimiter.
      const valueEnd = next >= 2 && bodyBuffer[next - 2] === 13 && bodyBuffer[next - 1] === 10
        ? next - 2
        : next;
      const valueBuf = bodyBuffer.slice(headerEnd + 4, valueEnd);

      const nameMatch = /name="([^"]+)"/i.exec(headersText);
      const fileMatch = /filename="([^"]+)"/i.exec(headersText);
      const fieldName = nameMatch?.[1];
      if (fieldName === 'file') {
        if (fileMatch?.[1]) filename = fileMatch[1];
        fileSize = valueBuf.length;
      } else if (fieldName === 'folder_id') {
        const raw = valueBuf.toString('utf8').trim();
        folderId = raw || null;
      }
    }
    start = next;
  }

  return { filename, fileSize, folderId };
}

function buildInitialState() {
  // K1-accurate shapes from backend/contracts/http/v1/*.json
  const plans = [
    {
      slug: 'guest',
      name: 'Guest',
      description: 'Try Clip Insights without an account: notes, screenshots and PDF export.',
      monthly_price_usd: 0.0,
      daily_summaries: 0,
      daily_chat_messages: 0,
      max_chat_query_chars: 0,
      transcript_token_budget: 0,
      storage_limit_mb: 0,
      max_file_size_mb: 0,
      max_note_chars: 500,
      max_notes_per_video: 10,
      max_screenshots_per_video: 10,
      cloud_sync: false,
    },
    {
      slug: 'free',
      name: 'Free',
      description: 'Everything you need to study smarter, free with an account.',
      monthly_price_usd: 0.0,
      daily_summaries: 5,
      daily_chat_messages: 15,
      max_chat_query_chars: 1000,
      transcript_token_budget: 8000,
      storage_limit_mb: 100,
      max_file_size_mb: 10,
      max_note_chars: 1000,
      max_notes_per_video: 100,
      max_screenshots_per_video: 40,
      cloud_sync: false,
    },
    {
      slug: 'pro',
      name: 'Pro',
      description: 'For daily learners: more AI, longer context and 1 GB of storage.',
      monthly_price_usd: 5.0,
      daily_summaries: 25,
      daily_chat_messages: 100,
      max_chat_query_chars: 2000,
      transcript_token_budget: 16000,
      storage_limit_mb: 1024,
      max_file_size_mb: 25,
      max_note_chars: 5000,
      max_notes_per_video: 300,
      max_screenshots_per_video: 100,
      cloud_sync: true,
    },
    {
      slug: 'premium',
      name: 'Premium',
      description: 'Maximum limits for power users, researchers and teams of one.',
      monthly_price_usd: 12.0,
      daily_summaries: 50,
      daily_chat_messages: 200,
      max_chat_query_chars: 4000,
      transcript_token_budget: 32000,
      storage_limit_mb: 5120,
      max_file_size_mb: 50,
      max_note_chars: 10000,
      max_notes_per_video: 1000,
      max_screenshots_per_video: 200,
      cloud_sync: true,
    },
  ];

  const folders = [
    {
      id: LECTURES_FOLDER_ID,
      name: 'Lectures',
      items: 1,
      size: 10 * MB,
      created_date: '2026-01-10T07:00:00Z',
    },
    {
      id: RESEARCH_FOLDER_ID,
      name: 'Research',
      items: 0,
      size: 0,
      created_date: '2026-01-11T07:00:00Z',
    },
  ];

  const files = [
    {
      id: INITIAL_FILE_1_ID,
      name: 'lecture-notes.pdf',
      path: `${API_ORIGIN}/storage/${INITIAL_FILE_1_ID}.pdf`,
      created_date: '2026-01-14T09:30:00Z',
      size: 10 * MB,
      folder_id: LECTURES_FOLDER_ID,
    },
    {
      id: INITIAL_FILE_2_ID,
      name: 'unfiled-summary.pdf',
      path: `${API_ORIGIN}/storage/${INITIAL_FILE_2_ID}.pdf`,
      created_date: '2026-01-13T08:00:00Z',
      size: 5 * MB,
      folder_id: UNFILED_FOLDER_ID,
    },
  ];

  return {
    profile: {
      id: USER_ID,
      email: 'e2e.learner@example.test',
      name: 'Ada Lovelace',
    },
    plans,
    myPlan: {
      plan: plans[1],
      usage: {
        summary: {
          used: 2,
          limit: 5,
          remaining: 3,
          resets_at: '2026-01-16T10:00:00+00:00',
        },
        chat: {
          used: 1,
          limit: 15,
          remaining: 14,
          resets_at: '2026-01-16T10:30:00+00:00',
        },
      },
    },
    allowedSpaceBytes: 100 * MB,
    folders,
    files,
    fileSequence: 3,
    folderSequence: 3,
    foldersGetStatus: 200,
    nextFoldersGate: null,
    nextUploadError: null,
  };
}

/**
 * Installs strict host isolation, console/pageerror guards, auth bootstrap, and
 * a stateful K1-accurate synthetic backend on the given browser context + page.
 */
export async function installDashboardHarness(context, page, { baseURL } = {}) {
  const allowedAppOrigin = new URL(baseURL).origin;
  const state = buildInitialState();

  const refreshToken = createSyntheticJwt();
  const accessToken = createSyntheticJwt();

  const requests = [];
  const unexpectedRequests = [];
  const pageErrors = [];
  const consoleErrors = [];
  // Each entry is one HTTP error response the mock deliberately served. A console error
  // consumes exactly one matching entry (same status and same request URL), so a later
  // failure from another URL, or a repeat beyond what was served, still fails the test.
  const expectedHttpErrors = [];
  const expectHttpError = (status, request) => expectedHttpErrors.push({ status, url: request.url() });

  await context.addInitScript((token) => {
    window.localStorage.setItem('refresh', token);
  }, refreshToken);

  page.on('pageerror', (error) => {
    pageErrors.push(error.stack || error.message || String(error));
  });

  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    const statusMatch = /responded with a status of (\d{3})/.exec(text);
    if (statusMatch) {
      const status = Number(statusMatch[1]);
      const url = message.location().url;
      const index = expectedHttpErrors.findIndex((entry) => entry.status === status && entry.url === url);
      if (index !== -1) {
        expectedHttpErrors.splice(index, 1);
        return;
      }
    }
    consoleErrors.push(text);
  });

  function corsHeaders(request) {
    const origin = request.headers().origin || allowedAppOrigin;
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    };
  }

  function jsonResponse(route, request, status, body) {
    return route.fulfill({
      status,
      contentType: 'application/json; charset=utf-8',
      headers: corsHeaders(request),
      body: JSON.stringify(body),
    });
  }

  function isFilesPath(pathname) {
    return pathname === '/api/userspace/files/' || pathname === '/api/files/files/';
  }

  function isFoldersPath(pathname) {
    return pathname === '/api/userspace/folders/' || pathname === '/api/files/folders/';
  }

  function isStoragePath(pathname) {
    return pathname === '/api/userspace/storage-info/' || pathname === '/api/files/storage-info/';
  }

  function serializeFolders() {
    return state.folders.map((folder) => {
      const inside = state.files.filter((file) => String(file.folder_id) === String(folder.id));
      return {
        ...folder,
        items: inside.length,
        size: inside.reduce((sum, file) => sum + Number(file.size || 0), 0),
      };
    });
  }

  // The app opens no WebSockets in these journeys. Close any that appear and record
  // them so a future socket fails the suite instead of reaching the network.
  await context.routeWebSocket(/.*/, (ws) => {
    unexpectedRequests.push(`WEBSOCKET ${ws.url()}`);
    ws.close({ code: 1008, reason: 'WebSockets are blocked by the e2e harness' });
  });

  await context.route('**/*', async (route) => {
    const request = route.request();
    const urlString = request.url();
    let parsed;
    try {
      parsed = new URL(urlString);
    } catch {
      unexpectedRequests.push(`${request.method()} ${urlString} (invalid URL)`);
      return route.abort('blockedbyclient');
    }

    if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') {
      return route.continue();
    }

    // Local preview server (built dashboard bundle + static assets)
    if (parsed.origin === allowedAppOrigin) {
      // @vercel/analytics injects /_vercel/insights/script.js in production builds.
      // Fulfill with empty JS so Vite's SPA fallback doesn't serve HTML for a <script>.
      if (parsed.pathname.startsWith('/_vercel/insights/')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript; charset=utf-8',
          body: '',
        });
      }
      return route.continue();
    }

    // Strict outbound host isolation: abort and record ANY external host.
    if (parsed.origin !== API_ORIGIN) {
      unexpectedRequests.push(`${request.method()} ${urlString}`);
      return route.abort('blockedbyclient');
    }

    const method = request.method().toUpperCase();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders(request), body: '' });
    }

    const { pathname } = parsed;
    requests.push({ method, pathname });

    // Synthetic PDF object storage on the allowed mock origin
    if (method === 'GET' && pathname.startsWith('/storage/') && pathname.endsWith('.pdf')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        headers: corsHeaders(request),
        body: DEFAULT_PDF_BYTES,
      });
    }

    if (method === 'POST' && pathname === '/api/account/refresh-token/') {
      return jsonResponse(route, request, 200, { access: accessToken });
    }

    if (method === 'GET' && pathname === '/api/account/profile/') {
      return jsonResponse(route, request, 200, state.profile);
    }

    if (method === 'GET' && pathname === '/api/plans/') {
      return jsonResponse(route, request, 200, { plans: state.plans });
    }

    if (method === 'GET' && pathname === '/api/plans/me/') {
      return jsonResponse(route, request, 200, state.myPlan);
    }

    if (method === 'GET' && isStoragePath(pathname)) {
      const usedSpace = state.files.reduce((sum, file) => sum + Number(file.size || 0), 0);
      return jsonResponse(route, request, 200, {
        message: 'success',
        allowed_space: state.allowedSpaceBytes,
        used_space: usedSpace,
      });
    }

    if (isFilesPath(pathname)) {
      if (method === 'GET') {
        return jsonResponse(route, request, 200, { files: state.files });
      }

      if (method === 'POST') {
        if (state.nextUploadError) {
          const failure = state.nextUploadError;
          state.nextUploadError = null;
          expectHttpError(failure.status, request);
          return jsonResponse(route, request, failure.status, failure.body);
        }

        const { filename, fileSize, folderId } = parseMultipartUpload(
          request.headers()['content-type'],
          request.postDataBuffer(),
        );
        const id = `00000000-0000-4000-8000-${String(state.fileSequence++).padStart(12, '0')}`;
        const created = {
          id,
          name: filename,
          path: `${API_ORIGIN}/storage/${id}.pdf`,
          created_date: '2026-01-15T12:00:00Z',
          size: fileSize,
          folder_id: folderId ?? UNFILED_FOLDER_ID,
        };
        state.files = [created, ...state.files];
        return jsonResponse(route, request, 200, { status: 'file uploaded', file: created });
      }

      if (method === 'PATCH') {
        const body = request.postDataJSON() || {};
        const target = state.files.find((file) => String(file.id) === String(body.file_id));
        if (!target) {
          expectHttpError(404, request);
          return jsonResponse(route, request, 404, { error: 'File not found' });
        }
        if (body.new_name !== undefined) target.name = body.new_name;
        if (body.folder_id !== undefined) target.folder_id = body.folder_id;
        return jsonResponse(route, request, 200, {
          message: 'File updated successfully',
          new_name: target.name,
          folder_id: target.folder_id,
        });
      }

      if (method === 'DELETE') {
        const body = request.postDataJSON() || {};
        const before = state.files.length;
        state.files = state.files.filter((file) => String(file.id) !== String(body.file_id));
        if (state.files.length === before) {
          expectHttpError(404, request);
          return jsonResponse(route, request, 404, { error: 'File not found' });
        }
        return jsonResponse(route, request, 200, { message: 'File deleted successfully' });
      }
    }

    if (isFoldersPath(pathname)) {
      if (method === 'GET') {
        if (state.nextFoldersGate) {
          const gate = state.nextFoldersGate;
          state.nextFoldersGate = null;
          await gate;
        }
        if (state.foldersGetStatus !== 200) {
          expectHttpError(state.foldersGetStatus, request);
          return jsonResponse(route, request, state.foldersGetStatus, {
            error: 'Temporary folder service failure',
          });
        }
        return jsonResponse(route, request, 200, serializeFolders());
      }

      if (method === 'POST') {
        const body = request.postDataJSON() || {};
        const id = `00000000-0000-4000-8000-f${String(state.folderSequence++).padStart(11, '0')}`;
        const folder = {
          id,
          name: body.name,
          items: 0,
          size: 0,
          created_date: '2026-01-15T12:00:00Z',
        };
        state.folders = [...state.folders, folder];
        return jsonResponse(route, request, 201, folder);
      }

      if (method === 'PATCH') {
        const body = request.postDataJSON() || {};
        const target = state.folders.find((folder) => String(folder.id) === String(body.folder_id));
        if (!target) {
          expectHttpError(404, request);
          return jsonResponse(route, request, 404, { error: 'Folder not found' });
        }
        target.name = body.new_name;
        return jsonResponse(route, request, 200, {
          success: true,
          message: `Folder renamed successfully to ${target.name}`,
          new_folder_name: target.name,
        });
      }

      if (method === 'DELETE') {
        const body = request.postDataJSON() || {};
        state.folders = state.folders.filter((folder) => String(folder.id) !== String(body.folder_id));
        state.files = state.files.filter((file) => String(file.folder_id) !== String(body.folder_id));
        return jsonResponse(route, request, 200, {
          message: 'Folder and all associated files deleted successfully',
          success: true,
        });
      }
    }

    unexpectedRequests.push(`${method} ${urlString} (unhandled mock route)`);
    return route.abort('blockedbyclient');
  });

  return {
    state,
    requests,
    unexpectedRequests,
    pageErrors,
    consoleErrors,
    rejectNextUploadWithQuota(body = K1_STORAGE_LIMIT_429) {
      state.nextUploadError = { status: 429, body };
    },
    setFoldersStatus(status) {
      state.foldersGetStatus = status;
    },
    pauseNextFoldersGet() {
      let release;
      state.nextFoldersGate = new Promise((resolve) => {
        release = resolve;
      });
      return release;
    },
    addServerFolder(name) {
      const id = `00000000-0000-4000-8000-f${String(state.folderSequence++).padStart(11, '0')}`;
      const folder = {
        id,
        name,
        items: 0,
        size: 0,
        created_date: '2026-01-15T13:00:00Z',
      };
      state.folders = [...state.folders, folder];
      return folder;
    },
    countRequests(method, pathPattern) {
      return requests.filter(
        (entry) => entry.method === method.toUpperCase() && pathPattern.test(entry.pathname),
      ).length;
    },
    // For a test that triggers blocked traffic on purpose: returns the recorded blocked
    // requests and clears them, together with the console errors Chromium logged for them.
    acknowledgeBlockedRequests() {
      const acknowledged = [...unexpectedRequests];
      unexpectedRequests.length = 0;
      const remaining = consoleErrors.filter(
        (text) => !text.includes('ERR_BLOCKED_BY_CLIENT') && !text.includes('WebSocket connection to'),
      );
      consoleErrors.splice(0, consoleErrors.length, ...remaining);
      return acknowledged;
    },
    assertNoUnexpectedActivity() {
      expect(unexpectedRequests, 'Unexpected outbound or unhandled requests').toEqual([]);
      expect(pageErrors, 'Uncaught page errors').toEqual([]);
      expect(consoleErrors, 'Unexpected console errors').toEqual([]);
    },
  };
}
