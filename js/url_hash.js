(() => {
	'use strict';

	const HASH_KEY = 'state';
	const STAT_KEYS = ['hp', 'at', 'df', 'sa', 'sd', 'sp'];
	const BOOST_KEYS = ['at', 'df', 'sa', 'sd', 'sp'];
	const SKIP_IDS = new Set(['share-url-btn']);

	let isApplying = false;

	function encodeState(obj) {
		const bytes = new TextEncoder().encode(JSON.stringify(obj));
		let bin = '';
		for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
		return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
	}

	function decodeState(b64) {
		if (!b64) return null;
		const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
		const pad = norm.length % 4 ? '='.repeat(4 - (norm.length % 4)) : '';
		const bin = atob(norm + pad);
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		return JSON.parse(new TextDecoder().decode(bytes));
	}

	function pickEl(sel) {
		return document.querySelector(sel);
	}

	function pickVal(sel) {
		const el = pickEl(sel);
		if (!el) return undefined;
		if (el.type === 'checkbox' || el.type === 'radio') return el.checked ? 1 : 0;
		return el.value;
	}

	function collectSide(prefix) {
		return {
			species: pickVal(`#${prefix} .poke-select, #${prefix} select[name*="species"], #${prefix}-poke`),
			level: pickVal(`#${prefix} .level, #${prefix}-level`),
			item: pickVal(`#${prefix} .item-select, #${prefix}-item`),
			ability: pickVal(`#${prefix} .ability-select, #${prefix}-ability`),
			nature: pickVal(`#${prefix} .nature-select, #${prefix}-nature`),
			tera: pickVal(`#${prefix} .tera-type, #${prefix}-tera`),
			status: pickVal(`#${prefix} .status, #${prefix}-status`),
			evs: STAT_KEYS.map(s => pickVal(`#${prefix} .ev .${s}, #${prefix}-ev-${s}`)),
			ivs: STAT_KEYS.map(s => pickVal(`#${prefix} .iv .${s}, #${prefix}-iv-${s}`)),
			boosts: BOOST_KEYS.map(s => pickVal(`#${prefix} .boost .${s}, #${prefix}-boost-${s}`)),
			moves: [1, 2, 3, 4].map(i => ({
				move: pickVal(`#${prefix} .move${i} .move-select, #${prefix}-move${i}`),
				crit: pickVal(`#${prefix} .move${i} .move-crit, #${prefix}-crit${i}`),
				z: pickVal(`#${prefix} .move${i} .move-z, #${prefix}-z${i}`)
			}))
		};
	}

	function collectExtraControls() {
		const extra = {};
		const controls = document.querySelectorAll('select[id], input[id], textarea[id]');
		for (const el of controls) {
			if (!el.id || SKIP_IDS.has(el.id)) continue;
			if (el.closest('#p1, #p2')) continue;
			if (el.type === 'button' || el.type === 'submit' || el.type === 'hidden') continue;
			if (el.type === 'checkbox' || el.type === 'radio') {
				extra[el.id] = el.checked ? 1 : 0;
			} else if (String(el.value || '').trim() !== '') {
				extra[el.id] = el.value;
			}
		}
		return extra;
	}

	function collectCalcState() {
		return {
			v: 2,
			mod: pickVal('#mod-select, #gen-select, select[name="mod"]'),
			p1: collectSide('p1'),
			p2: collectSide('p2'),
			field: {
				gameType: pickVal('input[name="gameType"]:checked') ?? pickVal('#gameType'),
				terrain: pickVal('input[name="terrain"]:checked') ?? pickVal('#terrain'),
				weather: pickVal('input[name="weather"]:checked') ?? pickVal('#weather'),
				isSR1: pickVal('#srL, #sr-p1'),
				isSR2: pickVal('#srR, #sr-p2'),
				reflect1: pickVal('#reflectL'),
				reflect2: pickVal('#reflectR'),
				lightScreen1: pickVal('#lightScreenL'),
				lightScreen2: pickVal('#lightScreenR'),
				auroraVeil1: pickVal('#auroraVeilL'),
				auroraVeil2: pickVal('#auroraVeilR')
			},
			extra: collectExtraControls()
		};
	}

	function setControl(el, value) {
		if (!el || value === undefined || value === null) return;
		if (el.type === 'checkbox' || el.type === 'radio') {
			el.checked = Boolean(value);
		} else if (el.tagName === 'SELECT') {
			const match = [...el.options].find(o => o.value === String(value) || o.textContent.trim() === String(value));
			if (!match) return;
			el.value = match.value;
		} else {
			el.value = String(value);
		}
		if (window.jQuery && window.jQuery(el).data('select2')) {
			window.jQuery(el).trigger('change.select2');
		}
		el.dispatchEvent(new Event('input', { bubbles: true }));
		el.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function applySide(prefix, data) {
		if (!data) return;
		const set = (sel, val) => setControl(pickEl(sel), val);
		set(`#${prefix} .poke-select, #${prefix} select[name*="species"], #${prefix}-poke`, data.species);
		set(`#${prefix} .level, #${prefix}-level`, data.level);
		set(`#${prefix} .item-select, #${prefix}-item`, data.item);
		set(`#${prefix} .ability-select, #${prefix}-ability`, data.ability);
		set(`#${prefix} .nature-select, #${prefix}-nature`, data.nature);
		set(`#${prefix} .tera-type, #${prefix}-tera`, data.tera);
		set(`#${prefix} .status, #${prefix}-status`, data.status);

		(data.evs || []).forEach((v, i) => set(`#${prefix} .ev .${STAT_KEYS[i]}, #${prefix}-ev-${STAT_KEYS[i]}`, v));
		(data.ivs || []).forEach((v, i) => set(`#${prefix} .iv .${STAT_KEYS[i]}, #${prefix}-iv-${STAT_KEYS[i]}`, v));
		(data.boosts || []).forEach((v, i) => set(`#${prefix} .boost .${BOOST_KEYS[i]}, #${prefix}-boost-${BOOST_KEYS[i]}`, v));

		(data.moves || []).forEach((m, i) => {
			if (!m) return;
			const idx = i + 1;
			set(`#${prefix} .move${idx} .move-select, #${prefix}-move${idx}`, m.move);
			set(`#${prefix} .move${idx} .move-crit, #${prefix}-crit${idx}`, m.crit);
			set(`#${prefix} .move${idx} .move-z, #${prefix}-z${idx}`, m.z);
		});
	}

	function readHashState() {
		const raw = location.hash.replace(/^#/, '');
		if (!raw) return null;
		const encoded = new URLSearchParams(raw).get(HASH_KEY);
		if (!encoded) return null;
		try {
			return decodeState(encoded);
		} catch {
			return null;
		}
	}

	function writeHash() {
		if (isApplying) return;
		const params = new URLSearchParams(location.hash.replace(/^#/, ''));
		params.set(HASH_KEY, encodeState(collectCalcState()));
		history.replaceState(null, '', '#' + params.toString());
	}

	function applyHashState() {
		const state = readHashState();
		if (!state || (state.v !== 1 && state.v !== 2)) return;

		isApplying = true;
		try {
			if (state.mod) {
				setControl(pickEl('#mod-select, #gen-select, select[name="mod"]'), state.mod);
			}
			const delay = state.mod ? 200 : 0;
			setTimeout(() => {
				applySide('p1', state.p1);
				applySide('p2', state.p2);
				const f = state.field || {};
				for (const [name, val] of [['gameType', f.gameType], ['terrain', f.terrain], ['weather', f.weather]]) {
					if (!val) continue;
					const r = document.querySelector(`input[name="${name}"][value="${CSS.escape(String(val))}"]`);
					if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
				}
				setControl(pickEl('#srL, #sr-p1'), f.isSR1);
				setControl(pickEl('#srR, #sr-p2'), f.isSR2);
				setControl(pickEl('#reflectL'), f.reflect1);
				setControl(pickEl('#reflectR'), f.reflect2);
				setControl(pickEl('#lightScreenL'), f.lightScreen1);
				setControl(pickEl('#lightScreenR'), f.lightScreen2);
				setControl(pickEl('#auroraVeilL'), f.auroraVeil1);
				setControl(pickEl('#auroraVeilR'), f.auroraVeil2);

				if (state.extra && typeof state.extra === 'object') {
					for (const [id, val] of Object.entries(state.extra)) {
						if (SKIP_IDS.has(id)) continue;
						setControl(document.getElementById(id), val);
					}
				}
				isApplying = false;
			}, delay);
		} catch {
			isApplying = false;
		}
	}

	function bindShareButton() {
		const btn = document.getElementById('share-url-btn');
		if (!btn || btn.dataset.udcBound === '1') return;
		btn.dataset.udcBound = '1';
		btn.addEventListener('click', async () => {
			writeHash();
			try {
				await navigator.clipboard.writeText(location.href);
				const prev = btn.textContent;
				btn.textContent = 'Copied!';
				setTimeout(() => { btn.textContent = prev || 'Copy Link'; }, 1400);
			} catch {
				prompt('Copy shareable URL:', location.href);
			}
		});
	}

	window.UDCUrlHash = { encodeState, decodeState, writeHash, applyHashState, collectCalcState };

	document.addEventListener('DOMContentLoaded', () => {
		bindShareButton();
		applyHashState();
		document.addEventListener('change', e => {
			if (isApplying) return;
			if (e.target && e.target.closest('#share-url-btn')) return;
			writeHash();
		}, true);
		window.addEventListener('hashchange', applyHashState);
	});
})();
