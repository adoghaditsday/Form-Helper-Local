const els = {};

document.addEventListener('DOMContentLoaded', async () => {
  cacheElements();
  buildJobCards();
  bindEvents();
  await refreshView();
});

function cacheElements() {
  const ids = [
    'statusBanner', 'authView', 'appView', 'showLoginBtn', 'showRegisterBtn',
    'loginForm', 'registerForm', 'loginUsername', 'loginPassword', 'registerUsername', 'registerPassword',
    'currentUser', 'logoutBtn', 'showIconsToggle', 'jobsContainer', 'saveProfileBtn',
    'firstName', 'middleName', 'lastName', 'birthday', 'address1', 'address2', 'city', 'state', 'zip', 'phone', 'email',
    'ssn', 'taxpayerId', 'filingStatus', 'dependents', 'additionalTaxInfo'
  ];

  for (const id of ids) {
    els[id] = document.getElementById(id);
  }
}

function bindEvents() {
  els.showLoginBtn.addEventListener('click', () => switchAuthTab('login'));
  els.showRegisterBtn.addEventListener('click', () => switchAuthTab('register'));

  els.loginForm.addEventListener('submit', handleLogin);
  els.registerForm.addEventListener('submit', handleRegister);
  els.logoutBtn.addEventListener('click', handleLogout);
  els.showIconsToggle.addEventListener('change', handleToggleIcons);
  els.saveProfileBtn.addEventListener('click', handleSaveProfile);
}

function buildJobCards() {
  els.jobsContainer.innerHTML = '';
  for (let i = 0; i < 3; i += 1) {
    const card = document.createElement('div');
    card.className = 'job-card';
    card.innerHTML = `
      <div class="job-card-title">Job ${i + 1}</div>
      <div class="grid two-col">
        <label class="span-2">Employer Name<input type="text" data-job="${i}" data-field="employerName" /></label>
        <label class="span-2">Employer Address<input type="text" data-job="${i}" data-field="employerAddress" /></label>
        <label>Employer Phone<input type="text" data-job="${i}" data-field="employerPhone" /></label>
        <label>Work Position<input type="text" data-job="${i}" data-field="position" /></label>
        <label>Start Date<input type="text" data-job="${i}" data-field="startDate" /></label>
        <label>End Date<input type="text" data-job="${i}" data-field="endDate" /></label>
        <label class="span-2">Reason for Leaving<textarea rows="2" data-job="${i}" data-field="reasonForLeaving"></textarea></label>
      </div>
    `;
    els.jobsContainer.appendChild(card);
  }
}

function switchAuthTab(tab) {
  const loginActive = tab === 'login';
  els.showLoginBtn.classList.toggle('active', loginActive);
  els.showRegisterBtn.classList.toggle('active', !loginActive);
  els.loginForm.classList.toggle('hidden', !loginActive);
  els.registerForm.classList.toggle('hidden', loginActive);
}

async function handleRegister(event) {
  event.preventDefault();

  const username = els.registerUsername.value.trim();
  const password = els.registerPassword.value;

  const response = await chrome.runtime.sendMessage({
    type: 'REGISTER_USER',
    payload: { username, password }
  });

  if (!response?.ok) {
    showStatus(response?.error || 'Registration failed.', 'error');
    return;
  }

  els.registerPassword.value = '';
  showStatus(response.message, 'success');
  await refreshView();
}

async function handleLogin(event) {
  event.preventDefault();

  const username = els.loginUsername.value.trim();
  const password = els.loginPassword.value;

  const response = await chrome.runtime.sendMessage({
    type: 'LOGIN_USER',
    payload: { username, password }
  });

  if (!response?.ok) {
    showStatus(response?.error || 'Login failed.', 'error');
    return;
  }

  els.loginPassword.value = '';
  showStatus(response.message, 'success');
  await refreshView();
}

async function handleLogout() {
  const response = await chrome.runtime.sendMessage({ type: 'LOGOUT_USER' });
  if (!response?.ok) {
    showStatus(response?.error || 'Could not sign out.', 'error');
    return;
  }

  showStatus('Signed out.', 'success');
  await refreshView();
}

async function handleToggleIcons() {
  const response = await chrome.runtime.sendMessage({
    type: 'TOGGLE_ICONS',
    payload: { enabled: els.showIconsToggle.checked }
  });

  if (!response?.ok) {
    els.showIconsToggle.checked = false;
    showStatus(response?.error || 'Could not update icon state.', 'error');
    return;
  }

  showStatus(response.showIcons ? 'Helper icons enabled.' : 'Helper icons disabled.', 'success');
}

async function handleSaveProfile() {
  const profile = collectProfileFromForm();

  const response = await chrome.runtime.sendMessage({
    type: 'SAVE_PROFILE',
    payload: { profile }
  });

  if (!response?.ok) {
    showStatus(response?.error || 'Could not save profile.', 'error');
    return;
  }

  showStatus(response.message, 'success');
}

function collectProfileFromForm() {
  return {
    general: {
      firstName: els.firstName.value.trim(),
      middleName: els.middleName.value.trim(),
      lastName: els.lastName.value.trim(),
      birthday: els.birthday.value.trim(),
      address1: els.address1.value.trim(),
      address2: els.address2.value.trim(),
      city: els.city.value.trim(),
      state: els.state.value.trim(),
      zip: els.zip.value.trim(),
      phone: els.phone.value.trim(),
      email: els.email.value.trim()
    },
    sensitive: {
      ssn: els.ssn.value.trim(),
      taxpayerId: els.taxpayerId.value.trim(),
      filingStatus: els.filingStatus.value.trim(),
      dependents: els.dependents.value.trim(),
      additionalTaxInfo: els.additionalTaxInfo.value.trim()
    },
    jobs: [0, 1, 2].map((index) => {
      const fields = document.querySelectorAll(`[data-job="${index}"]`);
      const job = {};
      fields.forEach((field) => {
        job[field.dataset.field] = field.value.trim();
      });
      return job;
    })
  };
}

function populateProfile(profile) {
  const general = profile?.general || {};
  const sensitive = profile?.sensitive || {};
  const jobs = Array.isArray(profile?.jobs) ? profile.jobs : [];

  els.firstName.value = general.firstName || '';
  els.middleName.value = general.middleName || '';
  els.lastName.value = general.lastName || '';
  els.birthday.value = general.birthday || '';
  els.address1.value = general.address1 || '';
  els.address2.value = general.address2 || '';
  els.city.value = general.city || '';
  els.state.value = general.state || '';
  els.zip.value = general.zip || '';
  els.phone.value = general.phone || '';
  els.email.value = general.email || '';

  els.ssn.value = sensitive.ssn || '';
  els.taxpayerId.value = sensitive.taxpayerId || '';
  els.filingStatus.value = sensitive.filingStatus || '';
  els.dependents.value = sensitive.dependents || '';
  els.additionalTaxInfo.value = sensitive.additionalTaxInfo || '';

  for (let i = 0; i < 3; i += 1) {
    const job = jobs[i] || {};
    const fields = document.querySelectorAll(`[data-job="${i}"]`);
    fields.forEach((field) => {
      field.value = job[field.dataset.field] || '';
    });
  }
}

function clearProfile() {
  populateProfile({ general: {}, sensitive: {}, jobs: [{}, {}, {}] });
}

async function refreshView() {
  const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  const loggedIn = !!state?.loggedInUser;

  els.authView.classList.toggle('hidden', loggedIn);
  els.appView.classList.toggle('hidden', !loggedIn);

  if (loggedIn) {
    els.currentUser.textContent = state.loggedInUser;
    els.showIconsToggle.checked = !!state.showIcons;
    populateProfile(state.profile || {});
  } else {
    els.currentUser.textContent = '';
    els.showIconsToggle.checked = false;
    clearProfile();
    switchAuthTab('login');
  }
}

function showStatus(message, type) {
  els.statusBanner.textContent = message;
  els.statusBanner.className = `status-banner ${type}`;
  setTimeout(() => {
    els.statusBanner.className = 'status-banner hidden';
  }, 4500);
}
