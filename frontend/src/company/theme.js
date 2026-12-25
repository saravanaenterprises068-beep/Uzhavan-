// Adapted from the Ramajeyam WordPress theme, GPL-2.0-or-later.
/**
 * Ramajeyam - Main JavaScript
 */
export function mountTheme() {
	'use strict';

	const field = document.querySelector('.field-corners');
	if (field) {
		const arm = field.querySelector('.field-arm');
		let lastScroll = window.scrollY;
		window.addEventListener('scroll', () => {
			if (Math.abs(window.scrollY - lastScroll) < 24) return;
			lastScroll = window.scrollY;
			// Advance the idle part of the loop only after both grain heads settle.
			const lift = arm.getAnimations().find(animation => animation.animationName === 'liftSheaf');
			const progress = lift?.effect.getComputedTiming().progress;
			if (progress == null || progress < 0.8) return;
			const advance = (1 - progress) * lift.effect.getTiming().duration;
			for (const animation of field.getAnimations({ subtree: true })) {
				if (animation.effect.getTiming().iterations === Infinity) animation.currentTime += advance;
			}
		}, { passive: true });
	}

	/* ── Sticky Header ── */
	const header = document.getElementById('masthead');
	if (header) {
		window.addEventListener('scroll', function () {
			header.classList.toggle('scrolled', window.scrollY > 40);
		}, { passive: true });
	}

	/* ── Back to top (mobile only) ── */
	const goTopBtn = document.getElementById('goTopBtn');
	if (goTopBtn) {
		window.addEventListener('scroll', function () {
			goTopBtn.classList.toggle('is-visible', window.scrollY > 400);
		}, { passive: true });

		goTopBtn.addEventListener('click', function () {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		});
	}

	/* ── Mobile Navigation ── */
	const hamburger      = document.getElementById('hamburger');
	const mobileOverlay  = document.getElementById('mobileNavOverlay');
	const mobileClose    = document.getElementById('mobileNavClose');

	function openMobileNav() {
		mobileOverlay.classList.add('open');
		hamburger.classList.add('active');
		hamburger.setAttribute('aria-expanded', 'true');
		document.body.style.overflow = 'hidden';
	}

	function closeMobileNav() {
		mobileOverlay.classList.remove('open');
		hamburger.classList.remove('active');
		hamburger.setAttribute('aria-expanded', 'false');
		document.body.style.overflow = '';
	}

	if (hamburger) {
		hamburger.addEventListener('click', function () {
			if (mobileOverlay && mobileOverlay.classList.contains('open')) {
				closeMobileNav();
			} else {
				openMobileNav();
			}
		});
	}
	if (mobileClose) mobileClose.addEventListener('click', closeMobileNav);
	if (mobileOverlay) {
		mobileOverlay.addEventListener('click', function (e) {
			if (e.target === mobileOverlay) closeMobileNav();
		});
	}
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape' && mobileOverlay && mobileOverlay.classList.contains('open')) {
			closeMobileNav();
		}
	});

	/* ── Testimonials Carousel ── */
	function initTestimonialsCarousel() {
		const wrap   = document.querySelector('.testimonials-swiper');
		if (!wrap) return;

		const track  = wrap.querySelector('.swiper-wrapper');
		const slides = Array.from(wrap.querySelectorAll('.swiper-slide'));
		const prevBtn = document.querySelector('.testimonials-prev');
		const nextBtn = document.querySelector('.testimonials-next');
		const paginationEl = document.querySelector('.testimonials-pagination');

		if (!track || slides.length === 0) return;

		let current = 0;

		slides.forEach(function (s) { s.style.width = '100%'; });

		function buildPagination() {
			if (!paginationEl) return;
			paginationEl.innerHTML = '';
			slides.forEach(function (_, i) {
				const dot = document.createElement('span');
				dot.className = 'swiper-pagination-bullet' + (i === 0 ? ' swiper-pagination-bullet-active' : '');
				dot.addEventListener('click', function () { goTo(i); });
				paginationEl.appendChild(dot);
			});
		}

		function updatePagination() {
			if (!paginationEl) return;
			const dots = paginationEl.querySelectorAll('.swiper-pagination-bullet');
			dots.forEach(function (d, i) {
				d.classList.toggle('swiper-pagination-bullet-active', i === current);
			});
		}

		function goTo(idx) {
			current = (idx + slides.length) % slides.length;
			track.style.transition = 'transform 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
			track.style.transform  = 'translateX(-' + current * 100 + '%)';
			updatePagination();
		}

		if (prevBtn) prevBtn.addEventListener('click', function () { goTo(current - 1); });
		if (nextBtn) nextBtn.addEventListener('click', function () { goTo(current + 1); });

		buildPagination();

		/* Auto-advance */
		setInterval(function () { goTo(current + 1); }, 5000);
	}

	/* ── Counter Animation ── */
	function initCounters() {
		const counters = document.querySelectorAll('.counter-num[data-target]');
		if (!counters.length) return;

		const observer = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) return;
				observer.unobserve(entry.target);
				animateCounter(entry.target);
			});
		}, { threshold: 0.3 });

		counters.forEach(function (el) { observer.observe(el); });

		function animateCounter(el) {
			const target   = parseInt(el.dataset.target, 10);
			const duration = 2000;
			const start    = performance.now();

			function tick(now) {
				const elapsed  = now - start;
				const progress = Math.min(elapsed / duration, 1);
				const ease     = 1 - Math.pow(1 - progress, 3);
				el.textContent = Math.floor(ease * target);
				if (progress < 1) requestAnimationFrame(tick);
				else el.textContent = target;
			}
			requestAnimationFrame(tick);
		}
	}

	/* ── Smooth Scroll for anchor links ── */
	document.querySelectorAll('a[href^="#"]').forEach(function (link) {
		link.addEventListener('click', function (e) {
			const id = link.getAttribute('href').slice(1);
			if (!id) return;
			const target = document.getElementById(id);
			if (!target) return;
			e.preventDefault();
			closeMobileNav && closeMobileNav();
			const offset = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 80;
			window.scrollTo({ top: target.offsetTop - offset, behavior: 'smooth' });
		});
	});

	/* ── Ramajeyam Edge Carousel (centred active card) ── */
	function initEdgeCarousel() {
		const swiper = document.querySelector('.edge-swiper');
		if (!swiper) return;

		const track  = swiper.querySelector('.swiper-wrapper');
		const slides = Array.from(swiper.querySelectorAll('.swiper-slide'));
		const prev   = document.querySelector('.edge-prev');
		const next   = document.querySelector('.edge-next');
		if (!track || slides.length === 0) return;

		let page = 0; // index of the first slide in the current page

		function perView() {
			if (window.innerWidth < 640)  return 1; // mobile: 1 card per slide
			if (window.innerWidth < 1024) return 2; // tablet: 2 cards per slide
			return 3;                                // desktop: 3 cards per slide
		}

		// Narrower gap on small screens so the visible card(s) still have real room
		// to breathe - a full 24px gap on each side eats too much of a phone-width viewport.
		function gapSize() {
			return window.innerWidth < 640 ? 12 : 24;
		}

		function maxPage() {
			return Math.max(0, slides.length - perView());
		}

		function layout() {
			const pv  = perView();
			const gap = gapSize();
			const w   = (swiper.offsetWidth - gap * (pv - 1)) / pv;
			slides.forEach(function (s) { s.style.width = w + 'px'; s.style.marginRight = gap + 'px'; });
			page = Math.min(page, maxPage());
			update();
		}

		function update() {
			const pv         = perView();
			const gap        = gapSize();
			const slideFull  = slides[0].getBoundingClientRect().width + gap;
			const offset     = page * slideFull;
			track.style.transform = 'translateX(' + (-offset) + 'px)';

			// Only the CENTER card of the visible set pops white/elevated (matching the
			// design) - the others in the page stay in the muted "inactive" look, not
			// just whatever is or isn't currently visible.
			const activeIdx = page + Math.floor((pv - 1) / 2);
			slides.forEach(function (s, i) { s.classList.toggle('is-active', i === activeIdx); });

			// Prev/Next look "live" (filled, same as :hover) whenever more cards are
			// available in that direction, and drop back to the dim default when not.
			if (prev) {
				const prevAvailable = page > 0;
				prev.classList.toggle('is-enabled', prevAvailable);
				prev.classList.toggle('is-disabled', !prevAvailable);
				prev.disabled = !prevAvailable;
			}
			if (next) {
				const nextAvailable = page < maxPage();
				next.classList.toggle('is-enabled', nextAvailable);
				next.classList.toggle('is-disabled', !nextAvailable);
				next.disabled = !nextAvailable;
			}
		}

		// Each click moves by a full set of 3 cards.
		if (prev) prev.addEventListener('click', function () { page = Math.max(0, page - perView()); update(); });
		if (next) next.addEventListener('click', function () { page = Math.min(maxPage(), page + perView()); update(); });

		// Click a card to jump to the page containing it.
		slides.forEach(function (s, i) {
			s.addEventListener('click', function () { page = Math.min(maxPage(), i); update(); });
		});

		layout();
		window.addEventListener('resize', layout, { passive: true });
	}

	/* ── Request-a-Quote modal(s) ──
	   There can be more than one variant on the page at once (e.g. the Products/
	   Home version with Rice Category + Expected volume, and the Export version
	   with Company/Country/Packaging/Quantity) - each is any element with class
	   .quote-modal carrying its own data-quote-modal="<key>" identifier. A trigger
	   opens a specific one via data-quote-target="<key>" on the button; triggers
	   with no data-quote-target fall back to "products" so every existing button
	   already placed around the site keeps working unchanged. */
	function initQuoteModal() {
		const modals = document.querySelectorAll('.quote-modal');
		if (!modals.length) return;

		modals.forEach(function (modal) {
			const form      = modal.querySelector('.quote-form');
			const success   = modal.querySelector('.qf-success');
			const error     = modal.querySelector('.qf-error');
			const closers   = modal.querySelectorAll('.js-quote-close');
			const nameField = modal.querySelector('[data-qf-name]');
			const productIn = modal.querySelector('[data-qf-product]');
			const submitBtn = modal.querySelector('.qf-submit');
			const actions   = modal.querySelector('.qf-actions');

			function open(productName) {
				modal.classList.add('open');
				modal.setAttribute('aria-hidden', 'false');
				document.body.classList.add('quote-open');
				// Reset to a clean state every time the modal opens, in case it's
				// being reopened after a previous submit (success/error message
				// still showing, button disabled, old fields still filled in).
				if (form) { form.reset(); form.querySelector('.wa-enquiry')?.remove(); }
				// Hidden inputs keep their assigned value through form.reset().
				if (productIn) productIn.value = productName || '';
				if (success) success.hidden = true;
				if (error) error.hidden = true;
				if (actions) actions.style.display = '';
				if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send request'; }
				if (nameField) nameField.focus();
			}
			function close() {
				modal.classList.remove('open');
				modal.setAttribute('aria-hidden', 'true');
				document.body.classList.remove('quote-open');
			}

			modal._quoteOpen  = open;
			modal._quoteClose = close;

			closers.forEach(function (el) { el.addEventListener('click', close); });

		});

		document.querySelectorAll('.js-quote-open').forEach(function (btn) {
			btn.addEventListener('click', function () {
				const key   = btn.getAttribute('data-quote-target') || 'products';
				const modal = document.querySelector('.quote-modal[data-quote-modal="' + key + '"]');
				if (modal && modal._quoteOpen) modal._quoteOpen(btn.getAttribute('data-product') || '');
			});
		});

		document.addEventListener('keydown', function (e) {
			if (e.key !== 'Escape') return;
			const openModal = document.querySelector('.quote-modal.open');
			if (openModal && openModal._quoteClose) openModal._quoteClose();
		});
	}

	function initHeroVideoFacade() {
        const button = document.querySelector('.hero-video-facade');
        if (!button) return;
        const player = document.createElement('iframe');
        player.title = 'Ramajeyam Rice';
        player.allow = 'autoplay; encrypted-media; fullscreen';
        player.className = 'hero-banner-video';
        const origin = 'https://www.youtube-nocookie.com';
        const src = origin + '/embed/dJaujhqZcys?autoplay=1&playsinline=1&rel=0';
        // Keep the local poster visible if autoplay or embedded media is blocked.
        button.addEventListener('click', () => {
            player.tabIndex = 0;
            player.src = src + '&controls=1';
            player.classList.add('interactive');
            if (player.isConnected) button.remove();
            else button.replaceWith(player);
        });
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) return;
        player.tabIndex = -1;
        player.src = src + '&mute=1&controls=0&loop=1&playlist=dJaujhqZcys&enablejsapi=1';
        player.addEventListener('load', () => {
            player.contentWindow.postMessage(JSON.stringify({event: 'listening'}), origin);
        });
        function onPlayback(event) {
            if (event.origin !== origin || event.source !== player.contentWindow) return;
            let data;
            try { data = JSON.parse(event.data); } catch { return; }
            if (data.info?.playerState === 1) {
                button.remove();
                window.removeEventListener('message', onPlayback);
            }
        }
        window.addEventListener('message', onPlayback);
        button.before(player);
    }

    /* ── SIAL Paris 2026 exhibition promo popup - home page only (markup
	   only exists on the front page, so this no-ops everywhere else).
	   Opens automatically on first load, shown once per browser session
	   (sessionStorage) so it doesn't nag on every page the visitor opens
	   within the same visit - closing it also counts as "seen". ── */
	function initSialPromoModal() {
		const modal = document.getElementById('sialPromoModal');
		if (!modal) return;

		const SESSION_KEY = 'ramajeyamSialPromoSeen';
		let alreadySeen = false;
		try { alreadySeen = sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { /* private mode etc. - just show it */ }

		function markSeen() {
			try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) { /* ignore - non-critical */ }
		}
		function open() {
			modal.classList.add('open');
			modal.setAttribute('aria-hidden', 'false');
			document.body.classList.add('quote-open'); // reuses the same body-scroll-lock class as the quote modal
			markSeen();
		}
		function close() {
			modal.classList.remove('open');
			modal.setAttribute('aria-hidden', 'true');
			document.body.classList.remove('quote-open');
			markSeen();
		}

		modal.querySelectorAll('.js-sial-promo-close').forEach(function (el) {
			el.addEventListener('click', close);
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && modal.classList.contains('open')) close();
		});

		if (!alreadySeen) {
			setTimeout(open, 5000); // shows 5s after the page opens
		}
	}

	function initHarvestInvite() {
        const invite = document.querySelector('.harvest-invite');
        if (!invite) return;
        const key = 'uzhavan.farmerPromiseSeen';
        try {
            if (sessionStorage.getItem(key)) return;
        } catch { /* Storage may be disabled. */ }

        invite.querySelector('.harvest-close').addEventListener('click', () => invite.close());
        invite.addEventListener('click', event => {
            if (event.target === invite) invite.close();
        });
        invite.querySelector('a').addEventListener('click', () => invite.close());
        setTimeout(() => {
            if (document.querySelector('dialog[open], .quote-modal.open, .mobile-nav-overlay.open')) return;
            invite.showModal();
            try { sessionStorage.setItem(key, '1'); } catch { /* Optional session preference. */ }
        }, 5000);
    }

    /* ── Timeline plants: fixed corner art shown ONLY while the timeline section
	   overlaps the viewport. Hidden the moment the next section (or footer)
	   reaches the bottom corners where the plants sit. ── */
	function initTimelinePlants() {
		const section = document.querySelector('.about-timeline');
		if (!section) return;

		const plantZone = 180; // approx height the plants occupy at the viewport bottom
		const track    = section.querySelector('.tl-track');
		const line     = section.querySelector('.tl-line');
		const progress = section.querySelector('.tl-progress');
		const dots     = section.querySelectorAll('.tl-dot');
		let ticking = false;
		let lineTop = 0;      // line start offset within track (first dot center)
		let lineHeight = 0;   // distance between first and last dot centres

		// Anchor the center line so it starts at the FIRST dot and ends at the LAST dot.
		function layout() {
			if (!track || !line || dots.length < 2) return;
			const t     = track.getBoundingClientRect();
			const first = dots[0].getBoundingClientRect();
			const last  = dots[dots.length - 1].getBoundingClientRect();
			lineTop    = (first.top + first.height / 2) - t.top;
			lineHeight = (last.top + last.height / 2) - t.top - lineTop;
			line.style.top = lineTop + 'px';
			line.style.bottom = 'auto';
			line.style.height = lineHeight + 'px';
			if (progress) progress.style.top = lineTop + 'px';
		}

		function evaluate() {
			ticking = false;
			const r  = section.getBoundingClientRect();
			const vh = window.innerHeight || document.documentElement.clientHeight;
			// Active while the section has entered the viewport (top above the fold)
			// AND its bottom is still below the plant zone near the viewport bottom.
			const active = r.top < vh && r.bottom > (vh - plantZone);
			section.classList.toggle('is-active', active);

			// Fill the green progress line (within the dot range) up to viewport middle.
			if (track && progress) {
				const t = track.getBoundingClientRect();
				const fill = Math.max(0, Math.min(vh * 0.5 - (t.top + lineTop), lineHeight));
				progress.style.height = fill + 'px';
			}
		}
		function onScroll() {
			if (!ticking) { ticking = true; requestAnimationFrame(evaluate); }
		}

		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', function () { layout(); onScroll(); }, { passive: true });
		window.addEventListener('load', layout);
		layout();
		evaluate();
	}

	function initCommitmentVideo() {
        const section = document.querySelector('#values');
        if (!section) return;
        section.querySelectorAll('.value-play').forEach(button => button.addEventListener('click', () => {
			const item = button.closest('.value-item');
			const dialog = document.createElement('dialog');
			dialog.className = 'value-video-dialog';
			dialog.innerHTML = '<button type="button" aria-label="Close video">×</button><iframe title="Uzhavan rice journey" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
			dialog.querySelector('iframe').src = item.dataset.valueVideo;
			document.body.append(dialog); dialog.showModal();
			dialog.setAttribute('aria-label', 'Rice journey video');
            dialog.addEventListener('close', () => dialog.remove(), { once: true });
            const close = () => dialog.close();
			dialog.querySelector('button').addEventListener('click', close);
			dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
		}));
	}

	/* ── Segments tab switcher (+ per-panel carousel when >3 cards) ── */
	function initSegments() {
		const tabs   = document.querySelectorAll('.seg-tab');
		const panels = document.querySelectorAll('.seg-panel');
		if (!tabs.length) return;

		// Every panel is a slider now, regardless of how many items it has - one
		// full card per view on phones, 2 on tablets, 3 on laptop/desktop. A panel
		// only actually needs to scroll once it has MORE items than that (handled
		// live below, since PHP has no way to know viewport width at render time -
		// a 3-item panel needs to slide on mobile but not on desktop, so this can't
		// be decided once and baked into the markup).
		function gapFor() {
			return window.innerWidth < 640 ? 16 : 26;
		}

		function perView() {
			if (window.innerWidth < 640)  return 1;
			if (window.innerWidth < 1024) return 2;
			return 3;
		}

		function setupCarousel(panel) {
			const grid     = panel.querySelector('.seg-grid');
			const cards    = Array.from(panel.querySelectorAll('.seg-card'));
			const prev     = panel.querySelector('.seg-prev');
			const next     = panel.querySelector('.seg-next');
			const vp       = panel.querySelector('.seg-viewport');
			const controls = panel.querySelector('.seg-controls');
			if (!grid || cards.length === 0) return;

			let current = 0;

			function maxIndex() { return Math.max(0, Math.ceil(cards.length - perView())); }

			function updateControls() {
				const atMax = maxIndex() <= 0;
				if (controls) controls.classList.toggle('is-hidden', atMax);
				if (prev) prev.classList.toggle('is-disabled', current <= 0);
				if (next) next.classList.toggle('is-disabled', current >= maxIndex());
			}

			function layout() {
				const pv  = perView();
				const gap = gapFor();
				const w   = (vp.offsetWidth - gap * (pv - 1)) / pv;
				grid.style.gap = gap + 'px';
				cards.forEach(function (c) { c.style.width = w + 'px'; });
				goTo(Math.min(current, maxIndex()));
			}

			function goTo(idx) {
				current = Math.max(0, Math.min(idx, maxIndex()));
				const w = cards[0].getBoundingClientRect().width + gapFor();
				grid.style.transition = 'transform 0.45s cubic-bezier(0.25,0.46,0.45,0.94)';
				grid.style.transform = 'translateX(' + (-current * w) + 'px)';
				updateControls();
			}

			if (prev) prev.addEventListener('click', function () { goTo(current - 1); });
			if (next) next.addEventListener('click', function () { goTo(current + 1); });

			panel._segLayout = layout; // expose so we can re-measure on tab show / resize
		}

		panels.forEach(function (p) { setupCarousel(p); });

		// Re-measure the active carousel (hidden panels have 0 width until shown).
		function relayoutActive() {
			const active = document.querySelector('.seg-panel.is-active');
			if (active && active._segLayout) active._segLayout();
		}

		tabs.forEach(function (tab) {
			tab.addEventListener('click', function () {
				const key = tab.getAttribute('data-seg');
				tabs.forEach(function (t) { t.classList.toggle('is-active', t === tab); });
				panels.forEach(function (p) {
					p.classList.toggle('is-active', p.getAttribute('data-seg') === key);
				});
				relayoutActive();
			});
		});

		window.addEventListener('resize', relayoutActive, { passive: true });
		relayoutActive();
	}

	/* ── Homepage blog cards: prev/next controls for the mobile swipe slider ──
	   The slider itself is pure CSS (scroll-snap), these buttons just nudge the
	   scroll position by one card - they're hidden above the mobile breakpoint
	   via CSS since .news-grid isn't scrollable there. */
	function initNewsSlider() {
		const grid = document.querySelector('.news-grid');
		const prev = document.querySelector('.news-prev');
		const next = document.querySelector('.news-next');
		if (!grid || !prev || !next) return;

		function cardStep() {
			const card = grid.querySelector('.news-card');
			if (!card) return 0;
			const gap = parseFloat(getComputedStyle(grid).gap) || 0;
			return card.getBoundingClientRect().width + gap;
		}

		function updateControls() {
			const maxScroll = grid.scrollWidth - grid.clientWidth;
			prev.classList.toggle('is-disabled', grid.scrollLeft <= 4);
			next.classList.toggle('is-disabled', grid.scrollLeft >= maxScroll - 4);
		}

		prev.addEventListener('click', function () {
			grid.scrollBy({ left: -cardStep(), behavior: 'smooth' });
		});
		next.addEventListener('click', function () {
			grid.scrollBy({ left: cardStep(), behavior: 'smooth' });
		});

		grid.addEventListener('scroll', updateControls, { passive: true });
		window.addEventListener('resize', updateControls, { passive: true });
		updateControls();
	}

	/* ── Exports page: "Global reach" region filter ── */
	function initGlobalReach() {
		const filters = document.querySelectorAll('.gr-filter');
		const list    = document.querySelector('.gr-list');
		if (!filters.length || !list) return;

		// Captured once, up front - these DOM nodes get moved between .gr-col
		// wrappers on every layout() call, never cloned or recreated.
		const items = Array.from(list.querySelectorAll('.gr-list-item'));

		function columnsForWidth() {
			const w = window.innerWidth;
			if (w <= 400) return 1;
			if (w <= 640) return 2;
			if (w <= 900) return 3;
			return 5;
		}

		// Distribute `visible` into `cols` columns, top-to-bottom, giving any
		// remainder to the FIRST columns (26 into 5 -> 6,5,5,5,5) instead of
		// dumping it all into the last column.
		function layout() {
			const activeBtn = document.querySelector('.gr-filter.is-active');
			const region    = activeBtn ? (activeBtn.getAttribute('data-region') || 'all') : 'all';
			const visible   = items.filter(function (item) {
				return region === 'all' || item.getAttribute('data-region') === region;
			});

			const cols      = columnsForWidth();
			const base      = Math.floor(visible.length / cols);
			const remainder = visible.length % cols;

			list.innerHTML = '';
			let idx = 0;
			for (let c = 0; c < cols; c++) {
				const colEl  = document.createElement('div');
				colEl.className = 'gr-col';
				const count = base + (c < remainder ? 1 : 0);
				for (let r = 0; r < count; r++) {
					colEl.appendChild(visible[idx]);
					idx++;
				}
				list.appendChild(colEl);
			}
		}

		filters.forEach(function (btn) {
			btn.addEventListener('click', function () {
				filters.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
				layout();
			});
		});

		window.addEventListener('resize', layout, { passive: true });
		layout();
	}

	/* ── Events page: year filter + sort ── */
	function initEventsListing() {
		const filters  = document.querySelectorAll('.ev-filter');
		const cards    = Array.from(document.querySelectorAll('.ev-card'));
		const cardsWrap = document.querySelector('.ev-cards');
		const sortSelect = document.querySelector('.js-ev-sort');
		if (!cards.length) return;

		let activeYear = 'all';

		function applyFilter() {
			cards.forEach(function (card) {
				const match = activeYear === 'all' || card.getAttribute('data-year') === activeYear;
				card.style.display = match ? '' : 'none';
			});
		}

		filters.forEach(function (btn) {
			btn.addEventListener('click', function () {
				activeYear = btn.getAttribute('data-year') || 'all';
				filters.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
				applyFilter();
			});
		});

		if (sortSelect) {
			sortSelect.addEventListener('change', function () {
				const order = sortSelect.value;
				const sorted = cards.slice().sort(function (a, b) {
					const dateA = new Date(a.getAttribute('data-date') || 0).getTime();
					const dateB = new Date(b.getAttribute('data-date') || 0).getTime();
					return order === 'oldest' ? dateA - dateB : dateB - dateA;
				});
				sorted.forEach(function (card) { cardsWrap.appendChild(card); });
			});
		}
	}

	/* ── Custom-styled sort dropdown (Events page): a native <select>'s open option
	   list can't be restyled with CSS, so this drives a button + list UI instead
	   and mirrors the choice onto the hidden real <select> so initEventsListing()'s
	   existing "change" listener keeps doing the actual sorting untouched. ── */
	function initCustomSortDropdowns() {
		document.querySelectorAll('.ev-sort-custom').forEach(function (wrap) {
			const toggle    = wrap.querySelector('.ev-sort-toggle');
			const label     = wrap.querySelector('.ev-sort-toggle-label');
			const list      = wrap.querySelector('.ev-sort-list');
			const options   = Array.from(wrap.querySelectorAll('.ev-sort-option'));
			const nativeSel = wrap.parentElement.querySelector('.ev-sort-native');
			if (!toggle || !list || !nativeSel) return;

			function close() {
				wrap.classList.remove('is-open');
				toggle.setAttribute('aria-expanded', 'false');
				list.hidden = true;
			}
			function open() {
				wrap.classList.add('is-open');
				toggle.setAttribute('aria-expanded', 'true');
				list.hidden = false;
			}

			toggle.addEventListener('click', function () {
				if (wrap.classList.contains('is-open')) close(); else open();
			});

			options.forEach(function (opt) {
				opt.addEventListener('click', function () {
					options.forEach(function (o) { o.classList.toggle('is-selected', o === opt); o.setAttribute('aria-selected', o === opt ? 'true' : 'false'); });
					label.textContent = opt.textContent;
					nativeSel.value = opt.getAttribute('data-value') || '';
					nativeSel.dispatchEvent(new Event('change', { bubbles: true }));
					close();
				});
			});

			document.addEventListener('click', function (e) {
				if (!wrap.contains(e.target)) close();
			});
			document.addEventListener('keydown', function (e) {
				if (e.key === 'Escape') close();
			});
		});
	}

	/* ── Events page: video lightbox for .ev-photo-video thumbnails (file or YouTube) ── */
	function initEventVideoModal() {
		const modal = document.getElementById('evVideoModal');
		if (!modal) return;

		const player      = document.getElementById('evVideoPlayer');
		const iframeWrap  = document.getElementById('evVideoIframeWrap');
		const closers     = modal.querySelectorAll('.ev-video-modal-close, .ev-video-modal-overlay');
		const triggers    = document.querySelectorAll('.ev-photo-video');

		function open(src, type) {
			if (type === 'youtube') {
				player.style.display = 'none';
				iframeWrap.innerHTML = '<iframe src="' + src + '" title="Event video" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
				iframeWrap.style.display = 'block';
			} else {
				iframeWrap.style.display = 'none';
				iframeWrap.innerHTML = '';
				player.style.display = 'block';
				player.src = src;
				player.play();
			}
			modal.classList.add('open');
			modal.setAttribute('aria-hidden', 'false');
			document.body.classList.add('ev-modal-open');
		}
		function close() {
			player.pause();
			player.removeAttribute('src');
			player.load();
			iframeWrap.innerHTML = '';
			iframeWrap.style.display = 'none';
			modal.classList.remove('open');
			modal.setAttribute('aria-hidden', 'true');
			document.body.classList.remove('ev-modal-open');
		}

		triggers.forEach(function (btn) {
			btn.addEventListener('click', function () {
				open(btn.getAttribute('data-video-src'), btn.getAttribute('data-video-type'));
			});
		});
		closers.forEach(function (el) { el.addEventListener('click', close); });
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && modal.classList.contains('open')) close();
		});
	}

	/* ── About page: Certifications grid - clicking a card opens its PDF in a modal.
	   The iframe src gets #toolbar=0&navpanes=0&scrollbar=0 appended so the browser's
	   built-in PDF viewer hides its own toolbar (incl. the download button) - a deterrent
	   against casual downloading, not a hard technical block. ── */
	function initCertPdfModal() {
		const modal = document.getElementById('certPdfModal');
		if (!modal) return;

		const dialog  = modal.querySelector('.cert-pdf-modal-dialog');
		const frame   = document.getElementById('certPdfFrame');
		const title   = document.getElementById('certPdfModalTitle');
		const closers = modal.querySelectorAll('.cert-pdf-modal-close, .cert-pdf-modal-overlay');
		const cards   = document.querySelectorAll('.cert-card.has-pdf');
		let lastFocused = null;

		function open(card) {
			const pdfUrl = card.getAttribute('data-cert-pdf');
			if (!pdfUrl) return;
			lastFocused = card;
			title.textContent = card.getAttribute('data-cert-name') || 'Certificate';
			frame.src = pdfUrl + '#toolbar=0&navpanes=0&scrollbar=0';
			modal.classList.add('open');
			modal.setAttribute('aria-hidden', 'false');
			document.body.classList.add('cert-modal-open');
			modal.querySelector('.cert-pdf-modal-close').focus();
		}
		function close() {
			frame.src = '';
			modal.classList.remove('open');
			modal.setAttribute('aria-hidden', 'true');
			document.body.classList.remove('cert-modal-open');
			if (lastFocused) lastFocused.focus();
		}

		cards.forEach(function (card) {
			card.addEventListener('click', function () { open(card); });
			card.addEventListener('keydown', function (e) {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					open(card);
				}
			});
		});
		closers.forEach(function (el) { el.addEventListener('click', close); });
		dialog.addEventListener('contextmenu', function (e) { e.preventDefault(); });
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && modal.classList.contains('open')) close();
		});
	}

	/* ── Cooking Method page: inline video per variety + "Watch Video" jump-to-timestamp ──
	   Each variety's video plays inline in place (not a popup). A method card's "Watch
	   Video" button finds its variety's video by id, seeks to that method's start time,
	   and scrolls it into view - the same call works whether the video is above or far
	   below the button, which is what makes it work on a long mobile page too. ── */
	function initCookingMethodVideos() {
		const videoWraps = document.querySelectorAll('.cm-video');
		if (!videoWraps.length) return;

		function playVideo(wrap, seconds) {
			const type = wrap.getAttribute('data-video-type');
			const src  = wrap.getAttribute('data-video-src');
			const sec  = seconds || 0;

			if (type === 'youtube') {
				const sep = src.indexOf('?') === -1 ? '?' : '&';
				const url = src + sep + 'autoplay=1&start=' + sec;
				wrap.innerHTML = '<iframe src="' + url + '" title="Cooking method video" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
			} else {
				wrap.innerHTML = '<video controls playsinline autoplay></video>';
				const video = wrap.querySelector('video');
				video.addEventListener('loadedmetadata', function () {
					video.currentTime = sec;
				});
				video.src = src;
			}
		}

		videoWraps.forEach(function (wrap) {
			const thumb = wrap.querySelector('.cm-video-thumb');
			if (thumb) {
				thumb.addEventListener('click', function () { playVideo(wrap, 0); });
			}
		});

		document.querySelectorAll('.cm-method-watch').forEach(function (btn) {
			btn.addEventListener('click', function () {
				const targetId = btn.getAttribute('data-video-target');
				const wrap = targetId ? document.getElementById(targetId) : null;
				if (!wrap) return;
				const seconds = parseInt(btn.getAttribute('data-start') || '0', 10);
				playVideo(wrap, seconds);
				wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
			});
		});
	}

	/* Blog detail page: highlights the sidebar TOC link for whichever heading is
	   currently in view, and smooth-scrolls to a heading when its link is clicked
	   (offset by the sticky header height via each heading's scroll-margin-top). */
	function initBlogToc() {
		const links = document.querySelectorAll('.js-bd-toc-link');
		if (!links.length) return;

		const headings = [];
		links.forEach(function (link) {
			const target = document.getElementById(link.getAttribute('data-target'));
			if (target) headings.push({ link: link, target: target });
		});
		if (!headings.length) return;

		links.forEach(function (link) {
			link.addEventListener('click', function (e) {
				e.preventDefault();
				const target = document.getElementById(link.getAttribute('data-target'));
				if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
			});
		});

		function setActive(id) {
			links.forEach(function (link) {
				link.classList.toggle('is-active', link.getAttribute('data-target') === id);
			});
		}
		setActive(headings[0].target.id);

		if (!('IntersectionObserver' in window)) return;
		const headerOffset = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 84;
		const observer = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (entry) {
					if (entry.isIntersecting) setActive(entry.target.id);
				});
			},
			{ rootMargin: '-' + (headerOffset + 40) + 'px 0px -70% 0px' }
		);
		headings.forEach(function (h) { observer.observe(h.target); });
	}

		
		initTestimonialsCarousel();
		initEdgeCarousel();
		initCounters();
		initQuoteModal();
		initHeroVideoFacade();
		
		initSialPromoModal();
		initHarvestInvite();
		initTimelinePlants();
		initCommitmentVideo();
		
		initSegments();
		initNewsSlider();

		initGlobalReach();
		initEventVideoModal();
		initCertPdfModal();
		initEventsListing();
		initCustomSortDropdowns();
		initCookingMethodVideos();
		initBlogToc();
}
