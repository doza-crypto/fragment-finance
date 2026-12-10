// ==UserScript==
// @name         FRAGMENT // FINANCE — Stars autofill
// @namespace    https://fragment.com/
// @version      1.1.0
// @description  Fills the Fragment Stars recipient and quantity fields from FRAGMENT // FINANCE. Never submits or pays.
// @match        https://fragment.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  const username = (params.get('ff_username') || '').replace(/^@+/, '').trim();
  const stars = (params.get('ff_stars') || '').trim();
  if (!username || !/^\d+$/.test(stars) || Number(stars) < 1) return;

  const visible = el => !!(el && el.getClientRects().length &&
    getComputedStyle(el).visibility !== 'hidden' &&
    getComputedStyle(el).display !== 'none');

  const words = el => {
    const labels = el.labels ? [...el.labels].map(x => x.innerText || '').join(' ') : '';
    const parent = el.closest('label, [class*="field"], [class*="input"], [class*="form"]');
    return [
      labels,
      parent?.innerText || '',
      el.name,
      el.id,
      el.placeholder,
      el.getAttribute('aria-label'),
      el.getAttribute('autocomplete'),
      el.type
    ].filter(Boolean).join(' ').toLowerCase();
  };

  const setNativeValue = (el, value) => {
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const notify = message => {
    let box = document.getElementById('ff-autofill-notice');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ff-autofill-notice';
      box.style.cssText = 'position:fixed;z-index:2147483647;left:12px;right:12px;bottom:14px;padding:12px 15px;border-radius:12px;background:#102448;color:#fff;border:1px solid #69e4ff;font:14px/1.4 Arial,sans-serif;box-shadow:0 5px 25px #0008';
      document.body.appendChild(box);
    }
    box.textContent = message;
    setTimeout(() => box?.remove(), 10000);
  };

  const cleanTransferParams = () => {
    const clean = new URL(location.href);
    clean.searchParams.delete('ff_username');
    clean.searchParams.delete('ff_stars');
    history.replaceState(history.state, '', clean.pathname + clean.search + clean.hash);
  };

  let attempts = 0;
  let completed = false;

  const fill = () => {
    if (completed) return true;
    attempts++;

    const fields = [...document.querySelectorAll('input:not([type="hidden"]), textarea')]
      .filter(visible);
    if (!fields.length) return false;

    const userRe = /username|recipient|receiver|telegram|user name|получател|пользовател|юзернейм|аккаунт/;
    const starsRe = /star|quantity|amount|количеств|звезд|звёзд/;

    const ranked = fields.map(el => ({ el, text: words(el) }));
    const userField = ranked
      .filter(x => userRe.test(x.text) || x.el.autocomplete === 'username')
      .sort((a, b) => Number(b.el.autocomplete === 'username') - Number(a.el.autocomplete === 'username'))[0]?.el;

    const starField = ranked
      .filter(x => x.el !== userField && starsRe.test(x.text))
      .sort((a, b) => Number(b.el.type === 'number') - Number(a.el.type === 'number'))[0]?.el;

    // Fallback only for a clear visible text + numeric input pair.
    const fallbackUser = userField || fields.find(el =>
      el.type === 'text' || el.type === 'email' || el.tagName === 'TEXTAREA');
    const fallbackStars = starField || fields.find(el =>
      el !== fallbackUser && (el.type === 'number' || /numeric|decimal/.test(el.inputMode || '')));

    if (!fallbackUser || !fallbackStars) return false;

    setNativeValue(fallbackUser, '@' + username);
    setNativeValue(fallbackStars, stars);

    completed = true;
    cleanTransferParams();
    notify('FRAGMENT // FINANCE: данные подставлены. Проверь username и количество ⭐. Скрипт не оформляет и не оплачивает заказ.');
    return true;
  };

  const observer = new MutationObserver(() => {
    if (fill()) observer.disconnect();
    else if (attempts >= 40) {
      observer.disconnect();
      notify('FRAGMENT // FINANCE: поля не найдены автоматически. Введи username и количество вручную.');
    }
  });

  if (!fill()) {
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
    setTimeout(() => {
      observer.disconnect();
      if (!completed) notify('FRAGMENT // FINANCE: не удалось определить поля. Введи данные вручную.');
    }, 20000);
  }
})();
