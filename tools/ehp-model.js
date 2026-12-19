// Player defenses only. Enemy armor uses a different curve and cap (Update 36).
// Keep the damage fractions unrounded so very high mitigation stays finite.
window.ehpModel = (() => {
  'use strict';
  const maxStat = 1e9;
  const maxSources = 8;
  const targets = ['both', 'health', 'shields'];
  const validStat = value => Number.isFinite(value) && value >= 0 && value <= maxStat;
  const validPercent = value => Number.isFinite(value) && value >= 0 && value < 100;

  function calculate({health, armor, shields, overguard, sources = [], redirections = []}, bypass = false) {
    if (![health, armor, shields, overguard].every(validStat) ||
        !Array.isArray(redirections) || redirections.length > maxSources ||
        !Array.isArray(sources) || sources.length > maxSources) return null;

    let healthTaken = 300 / (300 + armor);
    let shieldTaken = 0.5;
    for (const source of sources) {
      if (!source || !targets.includes(source.target) || !validPercent(source.percent)) return null;
      const remaining = (100 - source.percent) / 100;
      if (source.target !== 'shields') healthTaken *= remaining;
      if (source.target !== 'health') shieldTaken *= remaining;
    }

    // Incoming damage passes through rows from top to bottom. Work backwards
    // from the damage each layer can take to find the original damage dealt.
    // A 90% row absorbs nine points per point passed on, up to its own limit.
    const pools = [];
    for (const source of redirections) {
      if (!source || !validPercent(source.percent) ||
          (source.capacity != null && !validStat(source.capacity))) return null;
      pools.push({ratio:source.percent / (100 - source.percent), remaining:source.capacity ?? Infinity});
    }
    pools.reverse();
    let redirected = 0;
    function protect(base) {
      for (const pool of pools) {
        const diverted = Math.min(pool.remaining, base * pool.ratio);
        pool.remaining -= diverted;
        redirected += diverted;
        base += diverted;
      }
      return base;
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
