const navigation = document.querySelector("#navbar-main");
const menuToggle = navigation.querySelector(".navbar-toggle");
const navLinks = document.querySelector("#navbar-collapse-1");

function closeMenu() {
  menuToggle.setAttribute("aria-expanded", "false");
  navLinks.classList.remove("is-open");
}

navigation.classList.add("enhanced");
menuToggle.hidden = false;
menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  navLinks.classList.toggle("is-open", !isOpen);
});
navLinks.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});
navigation.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuToggle.focus();
  }
});

function updateNavigationSurface() {
  navigation.classList.toggle("over-hero", window.scrollY <= 8);
}

window.addEventListener("scroll", updateNavigationSurface, { passive: true });
updateNavigationSurface();

const hero = document.querySelector("#bio");
const heroScene = hero.querySelector(".hero-scene");
const heroCanvas = hero.querySelector(".hero-particles");

function updateNavigationHeight() {
  hero.style.setProperty("--navigation-height", `${navigation.offsetHeight}px`);
}

updateNavigationHeight();
new ResizeObserver(updateNavigationHeight).observe(navigation);

const heroContext = heroCanvas.getContext("2d");

if (heroContext) {
  const heroMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const heroPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const heroStyle = getComputedStyle(hero);
  const dotColors = ["--teal", "--sage"].map(name => heroStyle.getPropertyValue(name).trim());
  const readableContent = hero.querySelectorAll(".hero-copy, .affiliation-strip");
  const rippleDuration = 950;
  let readingAreas = [];
  let particles = [];
  let width = 0;
  let height = 0;
  let heroFrame = 0;
  let ripples = [];
  let motionTime = 0;
  let lastFrameTime = null;
  let heroVisible = false;

  function drawHeroParticles() {
    const waveTime = motionTime / 1050;
    const animate = heroMotion.matches;
    const focalLength = 650;
    const originX = width / 2;
    const originY = height * 0.45;
    ripples = ripples.filter(ripple => motionTime - ripple.startedAt < rippleDuration);
    const activeRipples = ripples.map(ripple => {
      const age = motionTime - ripple.startedAt;
      const attack = Math.min(age / 180, 1);
      return {
        x: ripple.x,
        y: ripple.y,
        radius: age * 0.18,
        strength: ripple.strength * (1 - age / rippleDuration) ** 2 * attack ** 2 * (3 - 2 * attack),
      };
    });
    heroContext.clearRect(0, 0, width, height);
    for (const particle of particles) {
      const phase = waveTime - particle.x * Math.PI * 2;
      const ambientZ = animate ? Math.sin(phase) * 50 * particle.depth : 0;
      const ambientScale = focalLength / (focalLength - ambientZ);
      const baseX = particle.x * width - originX;
      const baseY = particle.y * height - originY;
      const ambientX = originX + baseX * ambientScale;
      const ambientY = originY + baseY * ambientScale;
      let rippleZ = 0;
      for (const ripple of activeRipples) {
        const dx = ambientX - ripple.x;
        const dy = ambientY - ripple.y;
        const distance = Math.hypot(dx, dy);
        const front = distance - ripple.radius;
        if (Math.abs(front) > 192) continue;
        const displacement = Math.cos(front / 28) * Math.exp(-((front / 64) ** 2)) * ripple.strength;
        rippleZ += displacement;
      }
      const z = ambientZ + Math.tanh(rippleZ / 12) * 12 * particle.depth;
      const rippleScale = focalLength / (focalLength - z);
      // Limit screen-space displacement to preserve dot spacing at every viewport size.
      const shift = Math.hypot(baseX, baseY) * Math.abs(rippleScale - ambientScale);
      const damping = shift > 0 ? 5.5 * Math.tanh(shift / 5.5) / shift : 1;
      const scale = ambientScale + (rippleScale - ambientScale) * damping;
      const x = originX + baseX * scale;
      const y = originY + baseY * scale;
      let opacityLimit = 1;
      for (const area of readingAreas) {
        const dx = Math.min(
          Math.max(area.left - x, 0, x - area.right),
          Math.max(area.left - (width - x), 0, width - x - area.right)
        );
        const dy = Math.max(area.top - y, 0, y - area.bottom);
        // Mirror the soft copy fade to keep both sides equally light and readable.
        opacityLimit = Math.min(opacityLimit, 0.1 + 0.9 * Math.min(1, Math.hypot(dx, dy) / 56));
      }
      heroContext.fillStyle = particle.color;
      heroContext.globalAlpha = Math.min(particle.opacity, opacityLimit);
      heroContext.beginPath();
      heroContext.arc(x, y, particle.radius * scale, 0, Math.PI * 2);
      heroContext.fill();
    }
  }

  function syncHeroAnimation() {
    if (heroMotion.matches && heroVisible && !document.hidden && width > 0 && height > 0) {
      if (!heroFrame) heroFrame = requestAnimationFrame(animateHeroParticles);
    } else {
      cancelAnimationFrame(heroFrame);
      heroFrame = 0;
      lastFrameTime = null;
    }
  }

  function animateHeroParticles(timestamp) {
    heroFrame = 0;
    if (lastFrameTime !== null) motionTime += Math.min(timestamp - lastFrameTime, 64);
    lastFrameTime = timestamp;
    drawHeroParticles();
    syncHeroAnimation();
  }

  function addHeroRipple(event) {
    if (event.pointerType !== "mouse") return;
    const bounds = heroScene.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) return;
    const x = Math.max(0, Math.min(width, event.clientX - bounds.left));
    const y = Math.max(0, Math.min(height, event.clientY - bounds.top));
    const previous = ripples[ripples.length - 1];
    const distance = previous ? Math.hypot(x - previous.x, y - previous.y) : 60;
    if (previous && (motionTime - previous.startedAt < 110 || distance < 24)) return;
    ripples.push({ x, y, startedAt: motionTime, strength: 28 + Math.min(distance, 100) * 0.2 });
    if (ripples.length > 10) ripples.shift();
    syncHeroAnimation();
  }

  function resetHeroParticles() {
    cancelAnimationFrame(heroFrame);
    heroFrame = 0;
    lastFrameTime = null;
    ripples = [];
    drawHeroParticles();
    syncHeroAnimation();
  }

  function resizeHeroParticles() {
    width = heroScene.clientWidth;
    height = heroScene.clientHeight;
    const sceneBounds = heroScene.getBoundingClientRect();
    const heroBounds = hero.getBoundingClientRect();
    const contentHeight = hero.clientHeight;
    const sceneOffset = heroBounds.top - sceneBounds.top;
    readingAreas = Array.from(readableContent, element => ({
      left: heroBounds.left - sceneBounds.left + element.offsetLeft - 8,
      right: heroBounds.left - sceneBounds.left + element.offsetLeft + element.offsetWidth + 8,
      top: sceneOffset + element.offsetTop - 8,
      bottom: sceneOffset + element.offsetTop + element.offsetHeight + 8,
    }));
    const navigationBounds = navigation.getBoundingClientRect();
    readingAreas.push({
      left: navigationBounds.left - sceneBounds.left - 8,
      right: navigationBounds.right - sceneBounds.left + 8,
      top: navigationBounds.top - sceneBounds.top - 8,
      bottom: navigationBounds.bottom - sceneBounds.top + 8,
    });
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    heroCanvas.width = Math.round(width * ratio);
    heroCanvas.height = Math.round(height * ratio);
    heroContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    const fields = [
      { x: 0.26, y: 0.4, rx: 0.66, ry: 0.67, weight: 0.55, color: dotColors[0] },
      { x: 0.74, y: 0.4, rx: 0.66, ry: 0.67, weight: 0.55, color: dotColors[1] },
    ];
    const spacing = Math.max(26, Math.sqrt(width * contentHeight / 1100));
    const columns = Math.ceil(width / spacing);
    const rows = Math.ceil(contentHeight / spacing);
    particles = [];
    for (let row = -Math.ceil(sceneOffset / spacing) - 1; row <= rows + 1; row += 1) {
      for (let column = -1; column <= columns + 1; column += 1) {
        // Seeded offsets add variation without reshuffling the dots on resize.
        const seed = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
        const variationX = seed - Math.floor(seed);
        const variationY = seed * 31.7 - Math.floor(seed * 31.7);
        const x = (column + (variationX - 0.5) * 0.3) * spacing / width;
        const y = (row + (variationY - 0.5) * 0.3) * spacing / contentHeight;
        let fade = 0;
        let color = dotColors[x > 0.55 ? 1 : 0];
        for (const field of fields) {
          const dx = (x - field.x) / field.rx;
          const dy = (y - field.y) / field.ry;
          const strength = Math.max(0, 1 - dx * dx - dy * dy) ** 1.5 * field.weight;
          if (strength > fade) {
            fade = strength;
            color = field.color;
          }
        }
        const coverage = 0.22 + fade * 0.78;
        const opacity = coverage * 0.6 * (0.9 + variationX * 0.1);
        particles.push({
          x,
          y: (sceneOffset + y * contentHeight + Math.sin(x * Math.PI * 2) * 22) / height,
          depth: 0.35 + fade * 0.8,
          radius: (0.6 + coverage * 1.5) * (0.85 + variationY * 0.3),
          opacity,
          color,
        });
      }
    }
    resetHeroParticles();
  }

  function configureHeroMotion() {
    resetHeroParticles();
    window.removeEventListener("pointermove", addHeroRipple);
    if (heroMotion.matches && heroPointer.matches) {
      window.addEventListener("pointermove", addHeroRipple, { passive: true });
    }
  }

  heroScene.classList.add("has-particles");
  new ResizeObserver(resizeHeroParticles).observe(heroScene);
  new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    syncHeroAnimation();
  }).observe(heroScene);
  document.addEventListener("visibilitychange", syncHeroAnimation);
  heroMotion.addEventListener("change", configureHeroMotion);
  heroPointer.addEventListener("change", configureHeroMotion);
  configureHeroMotion();
} else {
  console.warn("Canvas is unavailable; using the static hero decoration.");
}

const toolbar = document.querySelector(".research-toolbar");
const filters = toolbar.querySelectorAll("[data-filter]");
const publications = document.querySelectorAll(".publication-card");
const resultsCount = toolbar.querySelector(".results-count");
const years = document.querySelectorAll("#publications .year");

document.querySelectorAll("[data-disclosure]").forEach((button) => {
  const panel = document.getElementById(button.dataset.disclosure);
  panel.hidden = true;
  button.hidden = false;
  button.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded", String(!panel.hidden));
  });
});

toolbar.hidden = false;
filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    const topic = filter.dataset.filter;
    let count = 0;
    filters.forEach((button) => {
      button.setAttribute("aria-pressed", String(button === filter));
    });
    publications.forEach((publication) => {
      const matches = topic === "all" || publication.dataset.topics.split(" ").includes(topic);
      publication.hidden = !matches;
      if (matches) count += 1;
    });
    years.forEach((year) => {
      let sibling = year.nextElementSibling;
      let hasVisiblePublication = false;
      while (sibling && !sibling.classList.contains("year")) {
        if (sibling.matches(".publication-card:not([hidden])")) hasVisiblePublication = true;
        sibling = sibling.nextElementSibling;
      }
      year.hidden = !hasVisiblePublication;
    });
    resultsCount.textContent = `${count} ${count === 1 ? "publication" : "publications"}`;
  });
});
