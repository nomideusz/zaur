const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

const usernameInput = document.getElementById('username-input');
const validationHint = document.getElementById('validation-hint');
const resultsContainer = document.getElementById('results-container');
const registerPanel = document.getElementById('register-panel');
const registerForm = document.getElementById('register-form');
const selectedDomainId = document.getElementById('selected-domain-id');
const selectedEmailLabel = document.getElementById('selected-email-label');
const formError = document.getElementById('form-error');
const captchaQuestion = document.getElementById('captcha-question');
const passwordInput = document.getElementById('new-password');
const confirmPasswordInput = document.getElementById('confirm-password');
const strengthFill = document.getElementById('strength-fill');
const strengthLabel = document.getElementById('strength-label');
const submitBtn = document.getElementById('submit-btn');
const submitLabel = submitBtn.querySelector('span');
const loginEmailInput = document.getElementById('login-email');

const registerContent = document.getElementById('register-content');
const invitationBanner = document.getElementById('invitation-banner');
const inviteTokenInput = document.getElementById('invite-token');
const inviteEmailInput = document.getElementById('invite-email');
const captchaSection = document.getElementById('captcha-section');
const registerTagline = document.getElementById('register-tagline');

const applyIntro = document.getElementById('apply-intro');
const applyPanel = document.getElementById('apply-panel');
const applyForm = document.getElementById('apply-form');
const addressPicker = document.getElementById('address-picker');
const addressChoice = document.getElementById('address-choice');
const changeAddress = document.getElementById('change-address');
const availability = document.getElementById('availability');
const applyError = document.getElementById('apply-error');
const applySuccess = document.getElementById('apply-success');
const applyCaptchaQuestion = document.getElementById('apply-captcha-question');
const applySubmitBtn = document.getElementById('apply-submit-btn');
const applySubmitLabel = applySubmitBtn.querySelector('span');

let requiresInvitation = false;
let applicationsEnabled = false;
let applyMode = false;
let invitationReady = false;
let hasMagicLinkInvitation = false;
let inviteToken = '';
let inviteEmail = '';
let debounceTimer = null;
let selectedResult = null;
let checkAbortController = null;
let cachedDomains = [];

const STRENGTH_LABELS = ['Weak', 'Fair', 'Good', 'Strong', 'Very strong'];

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  const labels = STRENGTH_LABELS;
  return { score: Math.min(score, 4), label: labels[Math.min(score, 4)] };
}

function updateStrengthBar() {
  const { score, label } = getPasswordStrength(passwordInput.value);
  const length = passwordInput.value.length;
  strengthFill.dataset.score = !length ? '' : length < 8 ? '0' : String(score);
  strengthLabel.textContent = length < 8 ? 'At least 8 characters' : `Password strength: ${label.toLowerCase()}`;
}

function showFormError(message) {
  formError.textContent = message;
  formError.classList.add('is-visible');
}

function hideFormError() {
  formError.classList.remove('is-visible');
  formError.textContent = '';
}

function validateLocalUsername(value) {
  const normalized = value.toLowerCase().trim();
  if (!normalized) {
    return { valid: false, hint: '', username: '' };
  }
  if (normalized.length > 30) {
    return { valid: false, hint: 'Maximum 30 characters.', username: normalized };
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      hint: 'Letters, digits, dots, hyphens, underscores. Start and end with a letter or digit.',
      username: normalized,
    };
  }
  return { valid: true, username: normalized };
}

function sortedDomains() {
  return [...cachedDomains].sort((a, b) => a.name.localeCompare(b.name));
}

function renderExtensionList() {
  availability.textContent = cachedDomains.length ? 'Type a name to check availability' : 'No domains available.';
  resultsContainer.innerHTML = `
    <ul class="flex flex-wrap gap-1.5">${sortedDomains()
      .map((d) => `<li class="rounded-[3px] border border-[var(--z-hairline)] px-2 py-0.5 font-mono text-[11px] text-[var(--z-muted)]">@${escapeHtml(d.name)}</li>`)
      .join('')}</ul>`;
}

// One live status for the whole check. Keep the rows in place while typing,
// but never offer an address until this exact name has been checked.
function renderAddresses(username, results) {
  const available = new Set(results?.filter((r) => r.available).map((r) => r.domainId));
  const canChoose = !applyMode || applicationsEnabled;
  availability.textContent = !results ? 'Checking availability…'
    : !available.size ? 'All taken. Try another name.'
    : `${available.size} of ${cachedDomains.length} available`;
  const list = document.createElement('div');
  list.className = 'z-domain-pick';
  for (const domain of sortedDomains()) {
    const free = available.has(domain.id);
    const row = document.createElement('button');
    row.type = 'button';
    row.disabled = !free || !canChoose;
    row.className = 'z-domain-option' + (!results ? '' : free ? ' available' : ' taken');
    row.innerHTML = `
      <span class="z-domain-option__addr"><span class="z-result-name">${escapeHtml(username)}</span><span class="z-result-tld">@${escapeHtml(domain.name)}</span></span>
      <span class="z-result-status">${!results ? '' : free ? 'Available' : 'Taken'}</span>`;
    if (!row.disabled) row.addEventListener('click', () => selectDomain(username, domain));
    list.append(row);
  }
  resultsContainer.replaceChildren(list);
}

function applyInvitationUi() {
  if (hasMagicLinkInvitation) {
    if (captchaSection) captchaSection.classList.add('z-hidden');
    const captchaInput = document.getElementById('captcha-answer');
    if (captchaInput) captchaInput.required = false;
  }
}

function configureFormForPasswordManagers() {
  const loginUrl = window.ZaurSite?.loginUrl(window.ZAUR_SITE) || 'https://mail.zaur.app/signin';
  registerForm.action = loginUrl;
  registerForm.method = 'post';
}

function selectDomain(username, domain) {
  selectedResult = { username, domainId: domain.id };
  selectedDomainId.value = domain.id;
  const email = `${username}@${domain.name}`;
  selectedEmailLabel.textContent = email;
  loginEmailInput.value = email;
  addressPicker.classList.add('z-hidden');
  addressChoice.classList.remove('z-hidden');

  const panel = applyMode ? applyPanel : registerPanel;
  panel.classList.add('is-visible');

  if (applyMode) {
    hideApplyError();
    applySuccess.classList.add('z-hidden');
    applyForm.classList.remove('z-hidden');
    applySubmitBtn.disabled = false;
    applySubmitLabel.textContent = 'Send application';
    document.getElementById('apply-captcha-answer').value = '';
    loadApplyCaptcha();
  } else {
    hideFormError();
    if (!hasMagicLinkInvitation) {
      document.getElementById('captcha-answer').value = '';
      loadCaptcha();
    }
    applyInvitationUi();
  }

  (applyMode ? document.getElementById('apply-name') : passwordInput).focus();
}

changeAddress.addEventListener('click', () => {
  addressChoice.classList.add('z-hidden');
  addressPicker.classList.remove('z-hidden');
  registerPanel.classList.remove('is-visible');
  applyPanel.classList.remove('is-visible');
  selectedResult = null;
  selectedDomainId.value = '';
  loginEmailInput.value = '';
  usernameInput.focus();
  usernameInput.select();
});

function updateView() {
  clearTimeout(debounceTimer);
  checkAbortController?.abort();
  const { valid, hint, username } = validateLocalUsername(usernameInput.value);
  if (!cachedDomains.length) return;
  validationHint.textContent = hint || '';
  usernameInput.setAttribute('aria-invalid', String(!!hint));
  if (!valid) {
    renderExtensionList();
    return;
  }

  renderAddresses(username);
  debounceTimer = setTimeout(() => checkAvailability(username), 250);
}

async function checkAvailability(username) {
  checkAbortController = new AbortController();
  const { signal } = checkAbortController;
  try {
    const res = await fetch('/api/check-username', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
      signal,
    });
    const data = await res.json();
    if (signal.aborted) return;
    if (!res.ok) {
      showCheckError(data.error || 'Unable to check availability.');
      return;
    }
    renderAddresses(data.username, data.results);
  } catch {
    if (!signal.aborted) showCheckError('Unable to check availability.');
  }
}

function showCheckError(message, retryCheck = updateView) {
  availability.textContent = '';
  validationHint.textContent = message;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn-tactile';
  retry.textContent = 'Try again';
  retry.onclick = () => {
    usernameInput.focus();
    retryCheck();
  };
  resultsContainer.replaceChildren(retry);
}

async function loadCaptcha() {
  try {
    const res = await fetch('/api/captcha');
    const data = await res.json();
    captchaQuestion.textContent = data.question;
  } catch {
    captchaQuestion.textContent = 'Unable to load captcha';
  }
}

async function loadApplyCaptcha() {
  try {
    const res = await fetch('/api/captcha');
    const data = await res.json();
    applyCaptchaQuestion.textContent = data.question;
  } catch {
    applyCaptchaQuestion.textContent = 'Unable to load captcha';
  }
}

function showApplyError(message) {
  applyError.textContent = message;
  applyError.classList.add('is-visible');
}

function hideApplyError() {
  applyError.classList.remove('is-visible');
  applyError.textContent = '';
}

usernameInput.addEventListener('input', updateView);

passwordInput.addEventListener('input', updateStrengthBar);

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideFormError();

  if (!selectedResult) {
    showFormError('Select an available address.');
    return;
  }

  changeAddress.disabled = true;
  submitBtn.disabled = true;
  submitLabel.textContent = 'Creating account…';

  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...selectedResult,
        inviteToken: inviteTokenInput.value,
        inviteEmail: inviteEmailInput.value,
        password: passwordInput.value,
        confirmPassword: confirmPasswordInput.value,
        captchaAnswer: hasMagicLinkInvitation ? undefined : document.getElementById('captcha-answer').value,
        next: document.getElementById('next-path').value || undefined,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      showFormError(data.error || 'Registration failed.');
      if (data.captcha) {
        captchaQuestion.textContent = data.captcha;
      } else {
        loadCaptcha();
      }
      submitBtn.disabled = false;
      submitLabel.textContent = 'Create account';
      return;
    }

    sessionStorage.setItem('registeredEmail', data.email);
    if (data.recoveryEmail) {
      sessionStorage.setItem('registeredRecoveryEmail', data.recoveryEmail);
    } else {
      sessionStorage.removeItem('registeredRecoveryEmail');
    }
    if (data.passkeySetup?.token) {
      sessionStorage.setItem(
        'passkeySetup',
        JSON.stringify({ email: data.email, token: data.passkeySetup.token }),
      );
    } else {
      sessionStorage.removeItem('passkeySetup');
    }
    if (data.handoffUrl) {
      sessionStorage.setItem('handoffUrl', data.handoffUrl);
      // Came from another app (next set): go straight back, already signed in.
      if (document.getElementById('next-path').value) {
        window.location.href = data.handoffUrl;
        return;
      }
    } else {
      sessionStorage.removeItem('handoffUrl');
    }
    window.location.href = `/success?email=${encodeURIComponent(data.email)}`;
  } catch {
    showFormError('Network error. Please try again.');
    submitBtn.disabled = false;
    submitLabel.textContent = 'Create account';
  } finally {
    changeAddress.disabled = false;
  }
});

applyForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideApplyError();

  if (!selectedResult) {
    showApplyError('Select an available address first.');
    return;
  }

  const name = document.getElementById('apply-name').value.trim();
  const contactEmail = document.getElementById('apply-contact').value.trim();
  const message = document.getElementById('apply-message').value.trim();
  const captchaAnswer = document.getElementById('apply-captcha-answer').value;

  changeAddress.disabled = true;
  applySubmitBtn.disabled = true;
  applySubmitLabel.textContent = 'Sending…';

  try {
    const res = await fetch('/api/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...selectedResult,
        name,
        contactEmail,
        message,
        captchaAnswer,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      showApplyError(data.error || 'Unable to send application.');
      if (data.captcha) {
        applyCaptchaQuestion.textContent = data.captcha;
      } else {
        loadApplyCaptcha();
      }
      document.getElementById('apply-captcha-answer').value = '';
      applySubmitBtn.disabled = false;
      applySubmitLabel.textContent = 'Send application';
      return;
    }

    applyForm.classList.add('z-hidden');
    applySuccess.textContent =
      `Thanks! Your request for ${data.requestedEmail} has been sent. We'll review it and email ${contactEmail} with an invitation.`;
    applySuccess.classList.remove('z-hidden');
  } catch {
    showApplyError('Network error. Please try again.');
    applySubmitBtn.disabled = false;
    applySubmitLabel.textContent = 'Send application';
  } finally {
    changeAddress.disabled = false;
  }
});

function showRegisterFlow() {
  registerContent.classList.remove('z-hidden');
}

// Invite-only visitors with no valid magic link can still browse every address
// and apply for the one they want; selecting one opens the application form.
function enterApplyMode() {
  applyMode = true;
  invitationReady = true;
  // Without an invitation the picker leads to an application when requests are open.
  registerPanel.classList.add('z-hidden');
  applyPanel.classList.remove('z-hidden');
  if (registerTagline) registerTagline.textContent = 'Find your address';
  if (applyIntro) {
    if (!applicationsEnabled) {
      const body = document.getElementById('apply-intro-body');
      if (body) {
        body.textContent =
          'Applications are closed. You can still check which addresses are available.';
      }
    }
    applyIntro.classList.remove('z-hidden');
  }
  showRegisterFlow();
}

async function initInvitation() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next') || '';
  if (next.startsWith('/') && !next.startsWith('//')) {
    document.getElementById('next-path').value = next;
  }
  inviteToken = params.get('token')?.trim() || '';
  inviteEmail = params.get('email')?.trim() || '';

  try {
    const configRes = await fetch('/api/config');
    const config = await configRes.json();
    requiresInvitation = config.requiresInvitation === true;
    applicationsEnabled = config.applicationsEnabled === true;

    if (!requiresInvitation) {
      invitationReady = true;
      showRegisterFlow();
      return;
    }

    if (!inviteToken || !inviteEmail) {
      enterApplyMode();
      return;
    }

    const verifyRes = await fetch(
      `/api/invitation?${new URLSearchParams({ token: inviteToken, email: inviteEmail }).toString()}`,
    );
    const verifyData = await verifyRes.json();

    if (!verifyRes.ok || !verifyData.valid) {
      enterApplyMode();
      return;
    }

    invitationReady = true;
    hasMagicLinkInvitation = true;
    inviteTokenInput.value = inviteToken;
    inviteEmailInput.value = inviteEmail;
    invitationBanner.classList.remove('z-hidden');
    invitationBanner.innerHTML = `<span class="z-alert-title">You're invited</span><span class="mt-0.5 block">Pick any free address. The invitation went to <span class="font-mono text-[11.5px]">${escapeHtml(inviteEmail)}</span>.</span>`;
    showRegisterFlow();
    applyInvitationUi();
  } catch {
    enterApplyMode();
  }
}

async function init() {
  configureFormForPasswordManagers();
  await initInvitation();
  if (!invitationReady) {
    resultsContainer.innerHTML = '';
    return;
  }

  await loadDomains();
}

async function loadDomains() {
  resultsContainer.replaceChildren();
  validationHint.textContent = '';
  availability.textContent = 'Loading domains…';

  try {
    const domainsRes = await fetch('/api/domains');
    const { domains } = await domainsRes.json();
    if (!domainsRes.ok || !Array.isArray(domains)) {
      showCheckError('Unable to load domains.', loadDomains);
      return;
    }
    cachedDomains = domains;

    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q && !usernameInput.value) usernameInput.value = q;
    if (cachedDomains.length && usernameInput.value) {
      updateView();
    } else {
      renderExtensionList();
    }
  } catch {
    showCheckError('Unable to load domains.', loadDomains);
  }
}

init();
