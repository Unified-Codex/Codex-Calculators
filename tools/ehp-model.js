// Player defenses only. Enemy armor uses a different curve and cap (Update 36).
// Keep the damage fractions unrounded so very high mitigation stays finite.
window.ehpModel = (() => {
  'use strict';
  const maxStat = 1e9;
  const maxSources = 8;
  const targets = ['both', 'health', 'shields'];
  const validStat = value => Number.isFinite(value) && value >= 0 && value <= maxStat;
  const validPercent = value => Number.isFinite(value) && value >= 0 && value < 100;

  function calculate({health, armor, shields, overguard, sources = [], redirection = 0, capacity = null}, bypass = false) {
    if (![health, armor, shields, overguard].every(validStat) ||
        !validPercent(redirection) || (capacity !== null && !validStat(capacity)) ||
        !Array.isArray(sources) || sources.length > maxSources) return null;

    let healthTaken = 300 / (300 + armor);
    let shieldTaken = 0.5;
    for (const source of sources) {
      if (!source || !targets.includes(source.target) || !validPercent(source.percent)) return null;
      const remaining = (100 - source.percent) / 100;
      if (source.target !== 'shields') healthTaken *= remaining;
      if (source.target !== 'health') shieldTaken *= remaining;
    }

    // Redirection happens before layer-specific mitigation. For each point that
    // gets through a 90% Halo, nine are spent from the same Halo across layers.
    const divertedPerPoint = redirection / (100 - redirection);
    let remaining = capacity ?? Infinity, redirected = 0;
    function protect(base) {
      const diverted = Math.min(remaining, base * divertedPerPoint);
      remaining -= diverted;
      redirected += diverted;
      return base + diverted;
    }
    // Overguard ignores armor and ordinary reduction. A bypassed layer spends nothing.
    const guardEhp = protect(overguard);
    const shieldEhp = bypass ? 0 : protect(shields / shieldTaken);
    const healthEhp = protect(health / healthTaken);
    return {
      health: healthEhp, shields: shieldEhp, overguard: guardEhp, redirected,
      total: healthEhp + shieldEhp + guardEhp,
      healthTaken: healthEhp ? health / healthEhp : healthTaken,
      shieldTaken: shieldEhp ? shields / shieldEhp : shieldTaken,
      guardTaken: guardEhp ? overguard / guardEhp : 1,
      armorReduction: armor / (armor + 300)
    };
  }

  return {calculate, validStat, validPercent, maxStat, maxSources, targets};
})();
