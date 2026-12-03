/* @ds-bundle: {"format":4,"namespace":"SuperpowerChat","components":[{"name":"Button"},{"name":"Input"},{"name":"Controls"},{"name":"Chip"},{"name":"Avatar"},{"name":"Card"},{"name":"StatCard"},{"name":"SuperChat"},{"name":"ChatBubble"},{"name":"AmountPicker"},{"name":"ListRow"},{"name":"WebNav"},{"name":"TabBar"},{"name":"Overlay"}]} */
(function () {
  var P = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="M16 8l-2 6-6 2 2-6z"/>',
    chart: '<path d="M5 21V10M12 21V4M19 21v-7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    check: '<path d="M5 12l5 5L20 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2.4.6 4 2.3 4 5.2"/>'
  };

  function icon(name, size) {
    var s = size || 20;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  function mountIcons(root) {
    var list = (root || document).querySelectorAll('[data-icon]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      el.innerHTML = icon(el.getAttribute('data-icon'), parseInt(el.getAttribute('data-size'), 10) || 20);
      if (!el.className) el.className = 'spc-i';
    }
  }

  function formatIDR(n) {
    return 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatCompact(n) {
    if (n >= 1000000) return 'Rp' + (n / 1000000).toFixed(n % 1000000 ? 1 : 0).replace('.', ',') + 'jt';
    if (n >= 1000) return 'Rp' + (n / 1000).toFixed(n % 1000 ? 1 : 0).replace('.', ',') + 'rb';
    return 'Rp' + n;
  }

  var TIERS = [
    { tier: 1, min: 5000 }, { tier: 2, min: 20000 }, { tier: 3, min: 50000 },
    { tier: 4, min: 100000 }, { tier: 5, min: 250000 }, { tier: 6, min: 500000 }, { tier: 7, min: 1000000 }
  ];

  function tierFor(amount) {
    var t = 0;
    for (var i = 0; i < TIERS.length; i++) if (amount >= TIERS[i].min) t = TIERS[i].tier;
    return t;
  }

  window.SuperpowerChat = {
    icon: icon,
    mountIcons: mountIcons,
    formatIDR: formatIDR,
    formatCompact: formatCompact,
    tiers: TIERS,
    tierFor: tierFor
  };
})();
