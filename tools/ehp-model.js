// Player defenses only. Enemy armor uses a different curve and cap (Update 36).
// Keep the damage fractions unrounded so very high mitigation stays finite.
window.ehpModel = (() => {
  'use strict';
  const maxStat = 1e9;
  const maxSources = 8;
  const targets = ['both', 'health', 'shields'];
  const validStat = value => Number.isFinite(value) && value >= 0 && value <= maxStat;
  const validPercent = value => Number.isFinite(value) && value >= 0 && value < 100;

  function calculate({health, armor, shields, overguard, sources = []}, bypass = false) {
    if (![health, armor, shields, overguard].every(validStat) ||
        !Array.isArray(sources) || sources.length > maxSources) return null;

    let healthTaken = 300 / (300 + armor);
    let shieldTaken = 0.5;
    for (const source of sources) {
      if (!source || !targets.includes(source.target) || !validPercent(source.percent)) return null;
      const remaining = (100 - source.percent) / 100;
      if (source.target !== 'shields') healthTaken *= remaining;
      if (source.target !== 'health') shieldTaken *= remaining;
    }

    const healthEhp = health / healthTaken;
    const shieldEhp = bypass ? 0 : shields / shieldTaken;
    // Overguard is a separate pool. No armor or conventional DR applies to it.
    return {
      health: healthEhp, shields: shieldEhp, overguard,
      total: healthEhp + shieldEhp + overguard,
      healthTaken, shieldTaken, armorReduction: armor / (armor + 300)
    };
  }

  return {calculate, validStat, validPercent, maxStat, maxSources, targets};
})();
