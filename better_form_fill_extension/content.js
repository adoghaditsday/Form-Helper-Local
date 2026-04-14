const EMBLEM_URL = chrome.runtime.getURL('assets/F_emblem.png');
const ICON_CLASS = 'form-helper-local-emblem';
let scheduledRefresh = null;

function scheduleRefresh() {
  if (scheduledRefresh) {
    clearTimeout(scheduledRefresh);
  }
  scheduledRefresh = setTimeout(() => {
    scheduledRefresh = null;
    refreshIcons().catch((error) => console.error('Refresh icons failed:', error));
  }, 150);
}

function isVisible(el) {
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function isEligibleField(el) {
  if (!el || !isVisible(el)) return false;
  const tag = el.tagName?.toLowerCase();
  if (!['input', 'textarea'].includes(tag)) return false;
  if (el.disabled || el.readOnly) return false;
  if ((el.value || '').trim() !== '') return false;

  const type = (el.getAttribute('type') || '').toLowerCase();
  const disallowed = ['hidden', 'submit', 'button', 'checkbox', 'radio', 'file', 'image', 'range', 'color', 'password'];
  if (disallowed.includes(type)) return false;

  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function buildContextText(el) {
  const explicitLabel = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText : '';
  const placeholder = el.getAttribute('placeholder') || '';
  const ariaLabel = el.getAttribute('aria-label') || '';
  const name = el.getAttribute('name') || '';
  const id = el.getAttribute('id') || '';
  const closestLabel = el.closest('label')?.innerText || '';
  const parentText = (el.parentElement?.innerText || '').slice(0, 300);
  const previousText = (el.previousElementSibling?.innerText || '').slice(0, 150);

  return [explicitLabel, closestLabel, placeholder, ariaLabel, name, id, previousText, parentText]
    .filter(Boolean)
    .join(' | ')
    .toLowerCase();
}

function removeAllIcons() {
  document.querySelectorAll(`.${ICON_CLASS}`).forEach((node) => node.remove());
  document.querySelectorAll('[data-form-helper-added="1"]').forEach((el) => {
    el.dataset.formHelperAdded = '0';
  });
}

function positionIcon(el, img) {
  img.style.position = 'absolute';
  img.style.width = '18px';
  img.style.height = '18px';
  img.style.cursor = 'pointer';
  img.style.zIndex = '2147483647';
  img.style.opacity = '0.9';
  img.style.borderRadius = '4px';
  img.style.boxShadow = '0 1px 4px rgba(0,0,0,0.25)';
  img.style.background = 'rgba(255,255,255,0.9)';
  img.style.padding = '1px';

  const rect = el.getBoundingClientRect();
  const top = window.scrollY + rect.top + Math.max(0, (rect.height - 18) / 2);
  const left = window.scrollX + rect.right + 6;

  img.style.top = `${top}px`;
  img.style.left = `${left}px`;
}

function fillField(el, value) {
  const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
}

async function addIcon(el) {
  if (el.dataset.formHelperAdded === '1') return;
  el.dataset.formHelperAdded = '1';

  const img = document.createElement('img');
  img.src = EMBLEM_URL;
  img.alt = 'Fill field';
  img.title = 'Fill field';
  img.className = ICON_CLASS;
  positionIcon(el, img);

  img.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    const response = await chrome.runtime.sendMessage({
      type: 'GET_FILL_VALUE',
      payload: {
        context: buildContextText(el)
      }
    });

    if (response?.ok && response.value) {
      fillField(el, response.value);
      scheduleRefresh();
    }
  });

  document.documentElement.appendChild(img);
}

async function refreshIcons() {
  removeAllIcons();

  let state;
  try {
    state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  } catch (error) {
    return;
  }

  if (!state?.loggedInUser || !state?.showIcons) return;

  const fields = document.querySelectorAll('input, textarea');
  for (const el of fields) {
    if (isEligibleField(el)) {
      await addIcon(el);
    }
  }
}

window.addEventListener('scroll', scheduleRefresh, true);
window.addEventListener('resize', scheduleRefresh, true);

const observer = new MutationObserver(scheduleRefresh);
observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['value', 'style', 'class', 'placeholder', 'aria-label']
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.session) {
    scheduleRefresh();
  }
});

scheduleRefresh();
