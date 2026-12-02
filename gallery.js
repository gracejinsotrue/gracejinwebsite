// In gallery.js
import './gallery.css';
document.addEventListener('DOMContentLoaded', function () {
    // Make sure particles.js is behind our content
    const particlesJS = document.getElementById('particles-js');
    if (particlesJS) {
        particlesJS.style.zIndex = "-1"; // Set lower z-index
    }

    // --- Sticky section chips ---
    const jumpNav = document.querySelector('.section-jump');
    if (jumpNav) {
        const siteNav = document.querySelector('body > nav');
        const jumpLinks = Array.from(jumpNav.querySelectorAll('a'));
        const sections = jumpLinks.map(a => document.getElementById(a.getAttribute('href').slice(1)));

        const navHeight = () => (siteNav ? siteNav.getBoundingClientRect().height : 0);

        // The navbar is fixed and the chip bar sticks under it, so anchor jumps
        // need to clear both. Publish the real heights as CSS variables.
        function syncOffsets() {
            const isSticky = getComputedStyle(jumpNav).position === 'sticky';
            const root = document.documentElement.style;
            root.setProperty('--nav-h', navHeight() + 'px');
            root.setProperty('--jump-h', (isSticky ? jumpNav.getBoundingClientRect().height : 0) + 'px');
        }

        // Highlight whichever section is under the bar right now. The line has to
        // sit a little below where an anchor jump lands a section, or the section
        // you just jumped to reads as still-above and the previous one stays lit.
        function updateActive() {
            const stuckHeight = getComputedStyle(jumpNav).position === 'sticky'
                ? jumpNav.getBoundingClientRect().height
                : 0;
            const line = navHeight() + stuckHeight + 28;
            let current = 0;
            const tops = sections.map(section => (section ? section.getBoundingClientRect().top : Infinity));
            tops.forEach((top, i) => {
                if (top <= line) current = i;
            });
            // Sections sitting side by side (Animation and Comics) light up together
            jumpLinks.forEach((link, i) => {
                link.classList.toggle('active', i === current || Math.abs(tops[i] - tops[current]) < 2);
            });
        }

        let queued = false;
        function onScroll() {
            if (queued) return;
            queued = true;
            setTimeout(() => {
                queued = false;
                updateActive();
            }, 100);
        }

        syncOffsets();
        updateActive();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', () => {
            syncOffsets();
            updateActive();
        });
    }

    // --- Lightbox ---
    const lightbox = document.querySelector('.lightbox');
    const stage = lightbox.querySelector('.lightbox-stage');
    const infoTitle = lightbox.querySelector('.lightbox-info h3');
    const infoDesc = lightbox.querySelector('.lightbox-info .project-description');
    const closeBtn = lightbox.querySelector('.lightbox-close');
    const prevBtn = lightbox.querySelector('.lightbox-arrow.prev');
    const nextBtn = lightbox.querySelector('.lightbox-arrow.next');

    // Navigation stays inside the category you clicked into
    let currentGroup = [];
    let currentIndex = 0;

    function showItem(index) {
        if (!currentGroup.length) return;

        currentIndex = (index + currentGroup.length) % currentGroup.length;
        const item = currentGroup[currentIndex];
        const source = item.querySelector('img, video');

        stage.innerHTML = '';
        let media;
        if (source.tagName === 'IMG') {
            media = document.createElement('img');
            // Grid tiles may use a compressed file; the lightbox loads the original
            media.src = source.dataset.full || source.src;
            media.alt = source.alt;
        } else {
            media = document.createElement('video');
            media.src = source.querySelector('source').src;
            media.muted = true;
            media.loop = true;
            media.autoplay = true;
            media.controls = true;
            media.playsInline = true;
        }
        stage.appendChild(media);

        // Captions don't all carry a heading, so treat both parts as optional
        const caption = item.querySelector('figcaption');
        const titleEl = caption ? caption.querySelector('h3') : null;
        const descEl = caption ? caption.querySelector('.project-description') : null;

        infoTitle.textContent = titleEl ? titleEl.textContent.trim() : '';
        infoTitle.hidden = !infoTitle.textContent;
        infoDesc.textContent = descEl ? descEl.textContent.trim() : '';
        infoDesc.hidden = !infoDesc.textContent;

        // Hide arrows if the category only has one piece
        const hasSiblings = currentGroup.length > 1;
        prevBtn.hidden = !hasSiblings;
        nextBtn.hidden = !hasSiblings;
    }

    function openLightbox(item) {
        // Group by grid, not by section, so a category split into sub-projects
        // keeps each one's arrows inside that sub-project
        const group = item.closest('.art-grid') || item.closest('.category-section');
        currentGroup = Array.from(group.querySelectorAll('.art-item:not(.comic-item)'));
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        showItem(currentGroup.indexOf(item));
        closeBtn.focus();
    }

    function closeLightbox() {
        lightbox.hidden = true;
        stage.innerHTML = ''; // stops any playing video
        document.body.style.overflow = '';
    }

    // Comics open their own reader instead (see below)
    document.querySelectorAll('.art-item:not(.comic-item)').forEach(item => {
        item.addEventListener('click', () => openLightbox(item));

        // Make items tabbable for accessibility
        item.setAttribute('tabindex', '0');

        // Support keyboard navigation
        item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openLightbox(item);
            }
        });
    });

    closeBtn.addEventListener('click', closeLightbox);
    prevBtn.addEventListener('click', () => showItem(currentIndex - 1));
    nextBtn.addEventListener('click', () => showItem(currentIndex + 1));

    // Click the backdrop to close
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox || e.target === stage) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') {
            closeLightbox();
        } else if (e.key === 'ArrowLeft') {
            showItem(currentIndex - 1);
        } else if (e.key === 'ArrowRight') {
            showItem(currentIndex + 1);
        }
    });

    // Touch swipe support inside the lightbox
    let touchStartX = 0;

    stage.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
    }, false);

    stage.addEventListener('touchend', (e) => {
        const swipeThreshold = 50; // Minimum swipe distance
        const touchEndX = e.changedTouches[0].clientX;
        if (touchEndX < touchStartX - swipeThreshold) {
            // Swipe left
            showItem(currentIndex + 1);
        }
        if (touchEndX > touchStartX + swipeThreshold) {
            // Swipe right
            showItem(currentIndex - 1);
        }
    }, false);

    // --- Comics ---
    // A comic is a tile like any other piece. Clicking it opens a reader;
    // closing the reader leaves the tile showing the page you stopped on, and
    // opening it again picks up from there.
    function makeButton(className, label, glyph) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.setAttribute('aria-label', label);
        btn.innerHTML = glyph;
        return btn;
    }

    // Turns a comic's list of pages into a reader: one page at a time, with
    // arrows, a page counter and a thumbnail strip
    function buildReader(list) {
        const pages = Array.from(list.children);
        const images = pages.map(li => li.querySelector('img'));
        const total = pages.length;
        const aspect = images[0].getAttribute('width') / images[0].getAttribute('height') || 0.777;

        const el = document.createElement('div');
        el.className = 'comic-reader';
        el.style.setProperty('--page-aspect', aspect);

        const prevBtn = makeButton('comic-arrow prev', 'Previous page', '&#10094;');
        const nextBtn = makeButton('comic-arrow next', 'Next page', '&#10095;');
        const counter = document.createElement('p');
        counter.className = 'comic-counter';
        counter.setAttribute('aria-live', 'polite');

        const strip = document.createElement('div');
        strip.className = 'comic-thumbs';
        const thumbs = images.map((img, i) => {
            const btn = makeButton('comic-thumb', `Page ${i + 1}`, '');
            const thumb = document.createElement('img');
            thumb.src = img.dataset.thumb || img.src;
            thumb.alt = '';
            thumb.width = 240;
            thumb.height = Math.round(240 / aspect);
            thumb.loading = 'lazy';
            btn.appendChild(thumb);
            btn.addEventListener('click', () => show(i));
            strip.appendChild(btn);
            return btn;
        });

        list.hidden = false;
        // DOM order is the tab order; the grid places them visually
        el.append(prevBtn, list, nextBtn, counter, strip);

        let current = 0;
        let armed = false;

        // Fetch the pages around the current one so flipping doesn't wait on
        // the network. Nothing loads until someone shows interest in the comic.
        function preload() {
            if (!armed) return;
            [current, current + 1, current - 1, current + 2].forEach(i => {
                if (images[i]) images[i].loading = 'eager';
            });
        }

        // Scroll the strip itself; scrollIntoView would move the page too
        function centerThumb(behavior) {
            const thumb = thumbs[current];
            strip.scrollTo({
                left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
                behavior
            });
        }

        function show(index) {
            current = Math.max(0, Math.min(total - 1, index));
            pages.forEach((li, i) => li.classList.toggle('is-current', i === current));
            thumbs.forEach((btn, i) => btn.setAttribute('aria-current', i === current ? 'true' : 'false'));
            prevBtn.disabled = current === 0;
            nextBtn.disabled = current === total - 1;
            counter.textContent = `${current + 1} / ${total}`;
            preload();
            centerThumb('smooth');
        }

        prevBtn.addEventListener('click', () => show(current - 1));
        nextBtn.addEventListener('click', () => show(current + 1));

        // Click the left half of the page to go back, the right half to go on
        function stepAt(clientX) {
            const rect = list.getBoundingClientRect();
            return clientX - rect.left < rect.width / 2 ? -1 : 1;
        }

        function updateCursor(e) {
            const step = stepAt(e.clientX);
            const target = current + step;
            list.dataset.side = target < 0 || target >= total ? '' : (step < 0 ? 'prev' : 'next');
        }

        list.addEventListener('click', (e) => {
            show(current + stepAt(e.clientX));
            updateCursor(e);
        });
        list.addEventListener('mousemove', updateCursor);
        list.addEventListener('mouseleave', () => { delete list.dataset.side; });

        // Swipe. Only mostly-sideways swipes count.
        let touchX = null;
        let touchY = null;
        list.addEventListener('touchstart', (e) => {
            touchX = e.touches[0].clientX;
            touchY = e.touches[0].clientY;
        }, { passive: true });
        list.addEventListener('touchend', (e) => {
            if (touchX === null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            const dy = e.changedTouches[0].clientY - touchY;
            touchX = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                show(current + (dx < 0 ? 1 : -1));
            }
        });

        show(0);

        return {
            el,
            total,
            get current() { return current; },
            get page() { return images[current]; },
            step: (d) => show(current + d),
            arm() {
                armed = true;
                preload();
            },
            // the strip can only be centred once the reader is on screen
            refresh() { centerThumb('auto'); }
        };
    }

    const viewer = document.querySelector('.comic-viewer');
    let openComic = null;

    if (viewer) {
        const viewerTitle = viewer.querySelector('.comic-viewer-title');
        const viewerClose = viewer.querySelector('.lightbox-close');

        function openComicViewer(comic) {
            openComic = comic;
            viewerTitle.textContent = comic.title;
            viewer.setAttribute('aria-label', comic.title);
            viewer.querySelectorAll('.comic-reader').forEach(el => {
                if (el !== comic.reader.el) el.remove();
            });
            viewer.appendChild(comic.reader.el);
            viewer.hidden = false;
            document.body.style.overflow = 'hidden';
            comic.reader.arm();
            comic.reader.refresh();
            viewerClose.focus();
        }

        function closeComicViewer() {
            const comic = openComic;
            if (!comic) return;
            openComic = null;
            viewer.hidden = true;
            document.body.style.overflow = '';

            // Leave the tile on the page they stopped at
            const { current, total, page } = comic.reader;
            if (current === 0) {
                comic.cover.src = comic.coverSrc;
                comic.cover.alt = comic.coverAlt;
                comic.badge.textContent = `${total} pages`;
            } else {
                comic.cover.src = page.currentSrc || page.src;
                comic.cover.alt = page.alt;
                comic.badge.textContent = `page ${current + 1} / ${total}`;
            }
            // a refresh shouldn't pop the reader open again
            if (comic.item.id && location.hash === `#${comic.item.id}`) {
                history.replaceState(null, '', location.pathname + location.search);
            }
            comic.item.focus({ preventScroll: true });
        }

        document.querySelectorAll('.comic-item').forEach(item => {
            const list = item.querySelector('.comic-pages');
            const cover = item.querySelector('.comic-cover');
            if (!list || !cover || !list.children.length) return;

            const reader = buildReader(list);
            const badge = document.createElement('span');
            badge.className = 'comic-badge';
            badge.textContent = `${reader.total} pages`;
            cover.after(badge);

            const titleEl = item.querySelector('figcaption h3');
            const comic = {
                item,
                cover,
                badge,
                reader,
                coverSrc: cover.getAttribute('src'),
                coverAlt: cover.alt,
                title: titleEl ? titleEl.textContent.trim() : 'Comic'
            };

            item.setAttribute('tabindex', '0');
            item.addEventListener('click', () => openComicViewer(comic));
            item.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openComicViewer(comic);
                }
            });
            // Hovering or tabbing to the tile is a good sign they're about to read
            item.addEventListener('pointerenter', () => reader.arm(), { once: true });
            item.addEventListener('focus', () => reader.arm(), { once: true });

            // Arriving on gallery.html#<comic id> (the home page card links
            // here) opens the reader straight away
            if (item.id && location.hash === `#${item.id}`) openComicViewer(comic);
        });

        viewerClose.addEventListener('click', closeComicViewer);

        // Clicking the dark space around the reader closes it
        viewer.addEventListener('click', (e) => {
            if (e.target === viewer || (openComic && e.target === openComic.reader.el)) closeComicViewer();
        });

        document.addEventListener('keydown', (e) => {
            if (!openComic) return;
            if (e.key === 'Escape') {
                closeComicViewer();
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                openComic.reader.step(e.key === 'ArrowLeft' ? -1 : 1);
            } else if (e.key === 'Tab') {
                // keep keyboard focus inside the reader while it's open
                const focusable = Array.from(viewer.querySelectorAll('button:not(:disabled)'));
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (!viewer.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                } else if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
    }

    // Helper function to check if element is in viewport
    function isElementInViewport(el) {
        const rect = el.getBoundingClientRect();
        return (
            rect.top <= (window.innerHeight || document.documentElement.clientHeight) &&
            rect.bottom >= 0
        );
    }

    // Only play the grid videos that are actually on screen
    const videos = document.querySelectorAll('.art-item video');
    if ('IntersectionObserver' in window) {
        const videoObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const video = entry.target;
                    video.play().catch(() => { });
                } else {
                    const video = entry.target;
                    video.pause(); // Pause video when not in view to save resources
                }
            });
        });

        videos.forEach(video => {
            videoObserver.observe(video);
        });
    } else {
        // Fallback for browsers that don't support IntersectionObserver
        window.addEventListener('scroll', () => {
            videos.forEach(video => {
                if (isElementInViewport(video)) {
                    video.play().catch(() => { });
                } else {
                    video.pause();
                }
            });
        });
    }
});
