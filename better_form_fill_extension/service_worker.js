importScripts('crypto.js', 'fieldMatcher.js');

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(['accounts', 'session']);
  if (!data.accounts) {
    await chrome.storage.local.set({ accounts: {} });
  }
  if (!data.session) {
    await chrome.storage.local.set({
      session: {
        loggedInUser: null,
        showIcons: false
      }
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'REGISTER_USER':
          sendResponse(await registerUser(message.payload));
          break;
        case 'LOGIN_USER':
          sendResponse(await loginUser(message.payload));
          break;
        case 'LOGOUT_USER':
          sendResponse(await logoutUser());
          break;
        case 'GET_STATE':
          sendResponse(await getState());
          break;
        case 'SAVE_PROFILE':
          sendResponse(await saveProfile(message.payload));
          break;
        case 'TOGGLE_ICONS':
          sendResponse(await toggleIcons(message.payload));
          break;
        case 'GET_FILL_VALUE':
          sendResponse(await getFillValue(message.payload));
          break;
        default:
          sendResponse({ ok: false, error: 'Unknown request type.' });
      }
    } catch (error) {
      console.error('Service worker error:', error);
      sendResponse({ ok: false, error: error?.message || 'Unexpected error.' });
    }
  })();

  return true;
});

function makeDefaultProfile() {
  return {
    general: {
      firstName: '',
      middleName: '',
      lastName: '',
      fullName: '',
      birthday: '',
      address1: '',
      address2: '',
      city: '',
      state: '',
      zip: '',
      phone: '',
      email: ''
    },
    sensitive: {
      ssn: '',
      taxpayerId: '',
      filingStatus: '',
      dependents: '',
      additionalTaxInfo: ''
    },
    jobs: [
      makeDefaultJob(),
      makeDefaultJob(),
      makeDefaultJob()
    ]
  };
}

function makeDefaultJob() {
  return {
    employerName: '',
    employerAddress: '',
    employerPhone: '',
    position: '',
    startDate: '',
    endDate: '',
    reasonForLeaving: ''
  };
}

async function registerUser(payload) {
  const username = String(payload?.username || '').trim();
  const password = String(payload?.password || '');

  if (!username || !password) {
    return { ok: false, error: 'Username and password are required.' };
  }

  const { accounts } = await chrome.storage.local.get(['accounts']);
  const safeAccounts = accounts || {};

  if (safeAccounts[username]) {
    return { ok: false, error: 'That username already exists locally.' };
  }

  const salt = generateSaltBase64();
  const passwordHash = await derivePasswordHash(password, salt);

  safeAccounts[username] = {
    username,
    salt,
    passwordHash,
    createdAt: Date.now(),
    profile: makeDefaultProfile()
  };

  await chrome.storage.local.set({
    accounts: safeAccounts,
    session: {
      loggedInUser: username,
      showIcons: false
    }
  });

  return {
    ok: true,
    username,
    message: 'Account created locally. You are now signed in.'
  };
}

async function loginUser(payload) {
  const username = String(payload?.username || '').trim();
  const password = String(payload?.password || '');

  const { accounts, session } = await chrome.storage.local.get(['accounts', 'session']);
  const account = accounts?.[username];

  if (!account) {
    return { ok: false, error: 'Local account not found.' };
  }

  const computedHash = await derivePasswordHash(password, account.salt);
  if (computedHash !== account.passwordHash) {
    return { ok: false, error: 'Invalid username or password.' };
  }

  await chrome.storage.local.set({
    session: {
      ...(session || {}),
      loggedInUser: username
    }
  });

  return {
    ok: true,
    username,
    message: 'Signed in successfully.'
  };
}

async function logoutUser() {
  const { session } = await chrome.storage.local.get(['session']);
  await chrome.storage.local.set({
    session: {
      ...(session || {}),
      loggedInUser: null,
      showIcons: false
    }
  });
  return { ok: true };
}

async function getState() {
  const { accounts, session } = await chrome.storage.local.get(['accounts', 'session']);
  const loggedInUser = session?.loggedInUser || null;
  const showIcons = !!session?.showIcons;
  const account = loggedInUser ? accounts?.[loggedInUser] : null;

  return {
    ok: true,
    loggedInUser,
    showIcons,
    profile: account?.profile || null,
    accountCount: Object.keys(accounts || {}).length
  };
}

async function saveProfile(payload) {
  const { accounts, session } = await chrome.storage.local.get(['accounts', 'session']);
  const username = session?.loggedInUser;

  if (!username) {
    return { ok: false, error: 'You must be signed in to save profile data.' };
  }

  if (!accounts?.[username]) {
    return { ok: false, error: 'Signed-in account was not found.' };
  }

  accounts[username].profile = sanitizeProfile(payload?.profile);
  await chrome.storage.local.set({ accounts });

  return { ok: true, message: 'Profile saved locally.' };
}

async function toggleIcons(payload) {
  const { session } = await chrome.storage.local.get(['session']);
  const username = session?.loggedInUser;

  if (!username) {
    return { ok: false, error: 'Sign in first to enable form helper icons.' };
  }

  const nextValue = !!payload?.enabled;
  await chrome.storage.local.set({
    session: {
      ...(session || {}),
      showIcons: nextValue
    }
  });

  return { ok: true, showIcons: nextValue };
}

async function getFillValue(payload) {
  const { accounts, session } = await chrome.storage.local.get(['accounts', 'session']);
  const username = session?.loggedInUser;
  if (!username) {
    return { ok: false, value: '' };
  }

  const account = accounts?.[username];
  if (!account?.profile) {
    return { ok: false, value: '' };
  }

  const value = matchFieldValue(String(payload?.context || ''), account.profile);
  return { ok: true, value: value || '' };
}

function sanitizeProfile(profile) {
  const base = makeDefaultProfile();
  const incoming = profile || {};

  base.general = {
    ...base.general,
    ...(incoming.general || {})
  };

  base.sensitive = {
    ...base.sensitive,
    ...(incoming.sensitive || {})
  };

  const jobs = Array.isArray(incoming.jobs) ? incoming.jobs.slice(0, 3) : [];
  base.jobs = [0, 1, 2].map((index) => ({
    ...makeDefaultJob(),
    ...(jobs[index] || {})
  }));

  base.general.fullName = [
    base.general.firstName,
    base.general.middleName,
    base.general.lastName
  ].filter(Boolean).join(' ').trim();

  return base;
}
