import { isUtcIsoTimestamp } from '../lib/timestamp';

/**
 * Generated OpenAPI types for the HTTP surfaces this dashboard consumes.
 * Runtime parsers below enforce the same contract on untrusted payloads while
 * remaining tolerant of additive unknown fields.
 *
 * @typedef {import('../../contracts/http/schema').components} HttpContractComponents
 * The dashboard accepts older login replies without the informational message.
 * @typedef {HttpContractComponents['schemas']['LoginResponse']} BackendLogin
 * @typedef {Pick<BackendLogin, 'token'> & Partial<Pick<BackendLogin, 'msg'>>} LoginResponse
 * @typedef {HttpContractComponents['schemas']['RefreshedToken']} RefreshedToken
 * The storage meter reads two of the sizes; the others may change freely.
 * @typedef {Pick<HttpContractComponents['schemas']['StorageInfoResponse'], 'allowed_space' | 'used_space'>} StorageInfo
 * @typedef {HttpContractComponents['schemas']['UserProfile']} UserProfile
 * @typedef {HttpContractComponents['schemas']['Plan']} Plan
 * @typedef {HttpContractComponents['schemas']['UsageCounter']} UsageCounter
 * @typedef {HttpContractComponents['schemas']['Usage']} Usage
 * @typedef {HttpContractComponents['schemas']['MyPlanResponse']} MyPlanResponse
 * @typedef {HttpContractComponents['schemas']['CatalogEntry']} CatalogEntry
 * @typedef {HttpContractComponents['schemas']['SubscriptionResponse']} SubscriptionResponse
 * @typedef {NonNullable<HttpContractComponents['schemas']['SubscriptionState']>} Subscription
 * @typedef {HttpContractComponents['schemas']['CheckoutConfigResponse']} CheckoutConfig
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9-]+$/;

const PLAN_LIMIT_KEYS = /** @type {const} */ ([
  'daily_summaries',
  'daily_chat_messages',
  'max_chat_query_chars',
  'transcript_token_budget',
  'storage_limit_mb',
  'max_file_size_mb',
  'max_note_chars',
  'max_notes_per_video',
  'max_screenshots_per_video',
]);

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {value is string}
 */
function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * @param {unknown} value
 * @returns {value is number}
 */
function isNonNegativeFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * @param {unknown} value
 * @returns {value is number}
 */
function isNonNegativeSafeInteger(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/**
 * Validates POST /api/account/login/ and /api/account/google-login/ success payloads.
 * Accepts additive top-level and `token` fields; rejects missing or non-string tokens.
 * @param {unknown} value
 * @returns {LoginResponse}
 */
export function parseLoginResponse(value) {
  if (!isRecord(value) || !isRecord(value.token)) {
    throw new Error('Invalid login response');
  }
  const { access, refresh } = value.token;
  if (!isNonEmptyString(access) || !isNonEmptyString(refresh)) {
    throw new Error('Invalid login response');
  }
  if (value.msg !== undefined && typeof value.msg !== 'string') {
    throw new Error('Invalid login response');
  }
  return /** @type {LoginResponse} */ (value);
}

/**
 * Validates POST /api/account/refresh-token/ success payloads.
 * @param {unknown} value
 * @returns {RefreshedToken}
 */
export function parseRefreshedToken(value) {
  if (!isRecord(value) || !isNonEmptyString(value.access)) {
    throw new Error('The session could not be refreshed. Please try again.');
  }
  return /** @type {RefreshedToken} */ (value);
}

/**
 * Validates GET /api/userspace/storage-info/ payloads (sizes in bytes).
 * @param {unknown} value
 * @returns {StorageInfo}
 */
export function parseStorageInfo(value) {
  if (
    !isRecord(value) ||
    value.message !== 'success' ||
    !isNonNegativeFiniteNumber(value.allowed_space) ||
    !isNonNegativeFiniteNumber(value.used_space)
  ) {
    throw new Error('Storage unavailable');
  }
  return /** @type {StorageInfo} */ (/** @type {unknown} */ (value));
}

/**
 * Whether a file or folder record has what the library needs to show and act on
 * it. Ids are compared as text and sizes are optional, so neither is stricter here.
 * @param {unknown} value
 * @returns {value is { id: string | number, name: string }}
 */
function isLibraryRecord(value) {
  return isRecord(value) && (isNonEmptyString(value.id) || typeof value.id === 'number') && typeof value.name === 'string';
}

/**
 * Validates GET /api/userspace/files/ payloads. No files is an empty list, so a
 * missing one is an error and must never look like an empty library.
 * @param {unknown} value
 * @returns {import('./fileService').LibraryFile[]}
 */
export function parseFileListResponse(value) {
  if (!isRecord(value) || !Array.isArray(value.files) || !value.files.every(isLibraryRecord)) {
    throw new Error('Unexpected files response');
  }
  return /** @type {import('./fileService').LibraryFile[]} */ (value.files);
}

/**
 * Validates POST /api/userspace/files/ success payloads.
 * @param {unknown} value
 * @returns {import('./fileService').LibraryFile}
 */
export function parseUploadedFile(value) {
  if (!isRecord(value) || !isLibraryRecord(value.file)) throw new Error('Unexpected upload response');
  return /** @type {import('./fileService').LibraryFile} */ (value.file);
}

/**
 * Validates GET /api/userspace/folders/ payloads.
 * @param {unknown} value
 * @returns {import('./folderService').Folder[]}
 */
export function parseFolderListResponse(value) {
  if (!Array.isArray(value)) throw new Error('Unexpected folders response');
  return value.map(parseFolder);
}

/**
 * Validates one folder, as listed or as created by POST /api/userspace/folders/.
 * @param {unknown} value
 * @returns {import('./folderService').Folder}
 */
export function parseFolder(value) {
  if (!isLibraryRecord(value)) throw new Error('Unexpected folders response');
  return value;
}

/**
 * Extracts user-facing guidance and per-field errors from backend account error
 * envelopes (`NonFieldErrors`, `FieldErrors`, `WrappedDetailError`, and legacy
 * `{detail|message|error|msg}` bodies).
 * @param {unknown} value
 * @returns {{ message: string | undefined, fieldErrors: Record<string, string[]> }}
 */
export function parseAuthErrorPayload(value) {
  if (!isRecord(value)) return { message: undefined, fieldErrors: {} };

  /** @type {Record<string, string[]>} */
  const fieldErrors = Object.create(null);
  const errors = value.errors;
  /** @type {string | undefined} */
  let wrappedDetail;

  if (isRecord(errors)) {
    if (isNonEmptyString(errors.detail)) {
      wrappedDetail = errors.detail;
    }
    for (const [key, entry] of Object.entries(errors)) {
      if (!Array.isArray(entry)) continue;
      const texts = entry.filter(isNonEmptyString);
      if (texts.length > 0) fieldErrors[key] = texts;
    }
  }

  const firstFieldMessage = Object.entries(fieldErrors)
    .filter(([key]) => key !== 'non_field_errors')
    .map(([, messages]) => messages[0])[0];

  const message = [
    fieldErrors.non_field_errors?.[0],
    wrappedDetail,
    firstFieldMessage,
    value.detail,
    value.message,
    value.error,
    value.msg,
  ].find(isNonEmptyString);

  return { message, fieldErrors };
}

/**
 * Validates GET/PATCH /api/account/profile/ payloads.
 * Enforces that `id` is a non-empty string (UUID), never a number, `email` is a
 * non-empty string, and `name` is a string (empty string allowed, never null).
 * @param {unknown} value
 * @returns {UserProfile}
 */
export function parseUserProfile(value) {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' || !UUID_RE.test(value.id) ||
    !isNonEmptyString(value.email) ||
    typeof value.name !== 'string'
  ) {
    throw new Error('Invalid profile response');
  }
  return /** @type {UserProfile} */ (value);
}

/**
 * Validates one plan record from /api/plans/ or /api/plans/me/.
 * @param {unknown} value
 * @returns {Plan}
 */
export function parsePlan(value) {
  if (
    !isRecord(value) ||
    typeof value.slug !== 'string' ||
    !SLUG_RE.test(value.slug) ||
    !isNonEmptyString(value.name) ||
    typeof value.description !== 'string' ||
    !isNonNegativeFiniteNumber(value.monthly_price_usd) ||
    typeof value.cloud_sync !== 'boolean' ||
    !PLAN_LIMIT_KEYS.every((key) => isNonNegativeSafeInteger(value[key]))
  ) {
    throw new Error('Invalid plan response');
  }
  return /** @type {Plan} */ (value);
}

/**
 * Validates GET /api/plans/ payloads.
 * Allows an empty `plans` array (pricing unavailable state) and unknown fields;
 * rejects duplicate slugs or invalid plan entries.
 * @param {unknown} value
 * @returns {Plan[]}
 */
export function parsePlanListResponse(value) {
  if (!isRecord(value) || !Array.isArray(value.plans)) {
    throw new Error('Invalid plans response');
  }
  const plans = value.plans.map(parsePlan);
  if (new Set(plans.map((plan) => plan.slug)).size !== plans.length) {
    throw new Error('Invalid plans response');
  }
  return plans;
}

/**
 * Validates one usage counter (`usage.summary` or `usage.chat`) from /api/plans/me/.
 * Accepts `resets_at: null` or a UTC ISO-8601 string (`+00:00` or `Z`).
 * @param {unknown} value
 * @returns {UsageCounter}
 */
export function parseUsageCounter(value) {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.used) ||
    !isNonNegativeSafeInteger(value.limit) ||
    !isNonNegativeSafeInteger(value.remaining) ||
    (value.resets_at !== null && !isUtcIsoTimestamp(value.resets_at))
  ) {
    throw new Error('Invalid usage counter response');
  }
  return /** @type {UsageCounter} */ (value);
}

/**
 * Validates GET /api/plans/me/ payloads.
 * @param {unknown} value
 * @returns {MyPlanResponse}
 */
export function parseMyPlanResponse(value) {
  if (!isRecord(value) || !isRecord(value.usage)) {
    throw new Error('Invalid account plan response');
  }
  parsePlan(value.plan);
  parseUsageCounter(value.usage.summary);
  parseUsageCounter(value.usage.chat);
  return /** @type {MyPlanResponse} */ (value);
}

/**
 * Validates one billing catalog entry from GET /api/billing/catalog/.
 * Empty Paddle price IDs are valid (plan not yet synced); missing or non-string IDs fail.
 * @param {unknown} value
 * @returns {CatalogEntry}
 */
export function parseCatalogEntry(value) {
  if (
    !isRecord(value) ||
    typeof value.plan_slug !== 'string' ||
    !SLUG_RE.test(value.plan_slug) ||
    !isNonNegativeFiniteNumber(value.monthly_price_usd) ||
    !isNonNegativeFiniteNumber(value.annual_price_usd) ||
    typeof value.paddle_price_id_monthly !== 'string' ||
    typeof value.paddle_price_id_annual !== 'string'
  ) {
    throw new Error('Invalid billing catalog response');
  }
  return /** @type {CatalogEntry} */ (value);
}

/**
 * Validates GET /api/billing/catalog/ payloads.
 * Allows an empty `catalog` array (checkout unavailable state) and unknown fields.
 * @param {unknown} value
 * @returns {CatalogEntry[]}
 */
export function parseBillingCatalogResponse(value) {
  if (!isRecord(value) || !Array.isArray(value.catalog)) {
    throw new Error('Invalid billing catalog response');
  }
  const catalog = value.catalog.map(parseCatalogEntry);
  if (new Set(catalog.map((entry) => entry.plan_slug)).size !== catalog.length) {
    throw new Error('Invalid billing catalog response');
  }
  return catalog;
}

/**
 * Validates GET /api/billing/subscription/ payloads.
 * `subscription` is null, never missing, for a user who never subscribed.
 * @param {unknown} value
 * @returns {SubscriptionResponse}
 */
export function parseSubscriptionResponse(value) {
  if (!isRecord(value) || typeof value.checkout_pending !== 'boolean') {
    throw new Error('Invalid subscription response');
  }
  const { subscription } = value;
  if (subscription !== null && (
    !isRecord(subscription) ||
    typeof subscription.plan_slug !== 'string' ||
    !SLUG_RE.test(subscription.plan_slug) ||
    !isNonEmptyString(subscription.status) ||
    (subscription.billing_cycle !== 'monthly' && subscription.billing_cycle !== 'annual') ||
    (subscription.current_period_end !== null && !isUtcIsoTimestamp(subscription.current_period_end)) ||
    typeof subscription.cancel_at_period_end !== 'boolean'
  )) {
    throw new Error('Invalid subscription response');
  }
  return /** @type {SubscriptionResponse} */ (value);
}

/**
 * Validates POST /api/billing/checkout/ success payloads. Paddle needs every field:
 * without `user_id` the webhook cannot match the payment to the account.
 * @param {unknown} value
 * @returns {CheckoutConfig}
 */
export function parseCheckoutConfig(value) {
  if (
    !isRecord(value) ||
    typeof value.checkout_id !== 'string' || !UUID_RE.test(value.checkout_id) ||
    typeof value.user_id !== 'string' || !UUID_RE.test(value.user_id) ||
    !isNonEmptyString(value.environment) ||
    typeof value.client_token !== 'string' ||
    !isNonEmptyString(value.price_id) ||
    !isNonEmptyString(value.email)
  ) {
    throw new Error('Invalid checkout response');
  }
  return /** @type {CheckoutConfig} */ (value);
}
