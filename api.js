const DEFAULT_ZAI_BASE_URL = 'https://api.z.ai/api/anthropic';
// Dịch không cần model lớn: glm-4.5-air nhẹ, rẻ và tắt được thinking (~2s/tin khi đo thực tế).
const DEFAULT_ZAI_MODEL = 'glm-4.5-air';

// v1: chuyển URL PaaS cũ sang endpoint Anthropic. v2: đổi default cũ glm-5.3-flash sang glm-4.5-air.
function getZaiDefaultsMigration(config) {
  const version = config.zaiDefaultsVersion || 0;
  if (version >= 2) return {};
  const patch = { zaiDefaultsVersion: 2 };
  let baseUrl;
  try {
    baseUrl = normalizeApiBaseUrl(config.zaiBaseUrl || DEFAULT_ZAI_BASE_URL);
  } catch {
    return patch;
  }
  if (version < 1 && baseUrl === 'https://api.z.ai/api/paas/v4') {
    patch.zaiBaseUrl = DEFAULT_ZAI_BASE_URL;
    patch.zaiModel = DEFAULT_ZAI_MODEL;
  } else if (baseUrl === DEFAULT_ZAI_BASE_URL && (config.zaiModel === 'glm-5.3-flash' || (version < 1 && config.zaiModel === 'glm-4.5-flash'))) {
    patch.zaiModel = DEFAULT_ZAI_MODEL;
  }
  return patch;
}

function isAnthropicBaseUrl(baseUrl) {
  return /\/anthropic(?:\/v1)?$/.test(new URL(baseUrl).pathname);
}

function anthropicApiBaseUrl(baseUrl) {
  return baseUrl.endsWith('/v1') ? baseUrl : `${baseUrl}/v1`;
}

function normalizeApiBaseUrl(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('URL API không hợp lệ. Ví dụ: https://api.z.ai/api/paas/v4');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('URL API phải dùng HTTPS, không chứa tài khoản, mật khẩu hoặc tham số.');
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '').replace(/\/v1\/messages$/, '/v1');
  return url.href.replace(/\/+$/, '');
}
