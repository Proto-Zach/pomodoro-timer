// Theme library. A handful of hand-made themes plus generated families
// (36 hues x 12 styles), which adds up to well over 400 themes.
// Every theme provides the same set of CSS variables.

(function (root) {
  const hsl = (h, s, l, a) => {
    h = ((h % 360) + 360) % 360;
    return a == null ? `hsl(${h} ${s}% ${l}%)` : `hsl(${h} ${s}% ${l}% / ${a})`;
  };

  // [name, bg, surface, text, muted, focus, short, long]
  const CURATED = {
    Classics: [
      ['Tomato', '#ba4949', '#c15c5c', '#ffffff', '#f5d5d5', '#ffffff', '#ffe4c4', '#ffd700'],
      ['Ocean Break', '#38858a', '#4c9196', '#ffffff', '#d4ecee', '#ffffff', '#c8f7ff', '#fff3b0'],
      ['Deep Blue', '#397097', '#4d7fa3', '#ffffff', '#d6e4ef', '#ffffff', '#bfe6ff', '#ffe0a3'],
      ['Paper White', '#f7f5f0', '#ffffff', '#2b2b2b', '#7a7a7a', '#d9534f', '#3c8d6e', '#3a6ea5'],
      ['Ink Black', '#0b0b0c', '#18181b', '#f4f4f5', '#a1a1aa', '#f43f5e', '#22c55e', '#3b82f6'],
      ['Graphite', '#2d2f33', '#3a3d42', '#e8e8e8', '#9da3ab', '#ff7a59', '#5bd1a5', '#7aa2ff'],
    ],
    'Editor favorites': [
      ['Dracula', '#282a36', '#343746', '#f8f8f2', '#a4a8c4', '#ff79c6', '#50fa7b', '#bd93f9'],
      ['Nord', '#2e3440', '#3b4252', '#eceff4', '#a3abbd', '#88c0d0', '#a3be8c', '#b48ead'],
      ['Nord Snow', '#eceff4', '#e5e9f0', '#2e3440', '#5e6779', '#5e81ac', '#6a9955', '#b48ead'],
      ['Solarized Dark', '#002b36', '#073642', '#eee8d5', '#93a1a1', '#cb4b16', '#859900', '#268bd2'],
      ['Solarized Light', '#fdf6e3', '#eee8d5', '#073642', '#657b83', '#dc322f', '#859900', '#268bd2'],
      ['Gruvbox Dark', '#282828', '#3c3836', '#ebdbb2', '#a89984', '#fb4934', '#b8bb26', '#83a598'],
      ['Gruvbox Light', '#fbf1c7', '#ebdbb2', '#3c3836', '#7c6f64', '#cc241d', '#98971a', '#458588'],
      ['Monokai', '#272822', '#3e3d32', '#f8f8f2', '#a59f85', '#f92672', '#a6e22e', '#66d9ef'],
      ['One Dark', '#282c34', '#2f343f', '#dcdfe4', '#9da5b4', '#e06c75', '#98c379', '#61afef'],
      ['Tokyo Night', '#1a1b26', '#24283b', '#c0caf5', '#8189b0', '#f7768e', '#9ece6a', '#7aa2f7'],
      ['Catppuccin Mocha', '#1e1e2e', '#313244', '#cdd6f4', '#a6adc8', '#f38ba8', '#a6e3a1', '#89b4fa'],
      ['Catppuccin Latte', '#eff1f5', '#e6e9ef', '#4c4f69', '#6c6f85', '#d20f39', '#40a02b', '#1e66f5'],
      ['Rosé Pine', '#191724', '#26233a', '#e0def4', '#908caa', '#eb6f92', '#9ccfd8', '#c4a7e7'],
      ['Rosé Pine Dawn', '#faf4ed', '#f2e9e1', '#575279', '#797593', '#b4637a', '#56949f', '#907aa9'],
      ['Everforest', '#2d353b', '#343f44', '#d3c6aa', '#9da9a0', '#e67e80', '#a7c080', '#7fbbb3'],
      ['Kanagawa', '#1f1f28', '#2a2a37', '#dcd7ba', '#a6a69c', '#e46876', '#98bb6c', '#7e9cd8'],
      ['Ayu Mirage', '#1f2430', '#242936', '#cccac2', '#8a9199', '#ffcc66', '#87d96c', '#73d0ff'],
      ['GitHub Dark', '#0d1117', '#161b22', '#e6edf3', '#8d96a0', '#f78166', '#3fb950', '#58a6ff'],
      ['GitHub Light', '#ffffff', '#f6f8fa', '#1f2328', '#59636e', '#cf222e', '#1a7f37', '#0969da'],
      ['Night Owl', '#011627', '#0b2942', '#d6deeb', '#8badc1', '#f78c6c', '#addb67', '#82aaff'],
      ['Material Ocean', '#0f111a', '#1a1c25', '#babed8', '#717cb4', '#f07178', '#c3e88d', '#82aaff'],
      ['Synthwave', '#262335', '#34294f', '#ffffff', '#b6b1d8', '#ff7edb', '#72f1b8', '#36f9f6'],
      ['Cobalt', '#193549', '#1f4662', '#ffffff', '#9ab6cc', '#ff9d00', '#3ad900', '#ffc600'],
      ['Horizon', '#1c1e26', '#232530', '#e0e0e0', '#9da0a8', '#e95678', '#29d398', '#fab795'],
    ],
    Nature: [
      ['Forest Floor', 'linear-gradient(160deg,#1d3b2a,#0f2318)', '#24432f', '#e6f2e1', '#a7c4a6', '#f2b84b', '#8fd694', '#7cc6d6'],
      ['Moss', '#3b4a2f', '#46573a', '#eef3e2', '#b7c3a1', '#e9c46a', '#a7d48b', '#8ecae6'],
      ['Desert Dune', 'linear-gradient(170deg,#e9c891,#d49a5f)', '#f0d5a7', '#3d2614', '#7a5233', '#a8401e', '#4f7a3a', '#2f5f8a'],
      ['Glacier', 'linear-gradient(170deg,#e8f4fb,#b9dcef)', '#f4fbff', '#123247', '#4a6b80', '#1f78b4', '#2a9d8f', '#6a4c93'],
      ['Cherry Blossom', 'linear-gradient(160deg,#fde2ea,#f6c1d1)', '#fff0f4', '#5a2235', '#8c5468', '#d6336c', '#2f9e74', '#7048e8'],
      ['Autumn Leaves', 'linear-gradient(160deg,#7a2e0e,#3b1a0b)', '#8a3c18', '#fff1e0', '#e3b98f', '#ffb347', '#d4e157', '#80deea'],
      ['Lavender Field', 'linear-gradient(160deg,#6d5a9c,#3e2f66)', '#7a68a8', '#f6f0ff', '#cfc4ea', '#ffd6e8', '#c6f6d5', '#fff3b0'],
      ['Coral Reef', 'linear-gradient(160deg,#ff7e67,#006d77)', '#e46c5a', '#ffffff', '#ffe1d6', '#fff3b0', '#c8f7ff', '#ffd1dc'],
      ['Northern Lights', 'linear-gradient(160deg,#0b1d2e,#123f3a 55%,#2b1745)', '#132a3a', '#e8fff7', '#9fc9bd', '#7cffcb', '#7fd1ff', '#d19bff'],
      ['Thunderstorm', 'linear-gradient(170deg,#2c3440,#11161c)', '#333c4a', '#e9eef5', '#97a3b4', '#ffd23f', '#6ee7b7', '#93c5fd'],
      ['Volcano', 'linear-gradient(170deg,#1a0b08,#4a1208)', '#2a110c', '#ffe9dc', '#c99c8a', '#ff5a1f', '#ffc857', '#ff9f80'],
      ['Rainforest', 'linear-gradient(170deg,#0d3b2e,#05261c)', '#14493a', '#e3fff3', '#9dd4bf', '#ffd166', '#06d6a0', '#7cc6fe'],
      ['Snowfall', '#f2f5f8', '#ffffff', '#1d2a36', '#5b6b7a', '#e63946', '#2a9d8f', '#457b9d'],
      ['Sunrise', 'linear-gradient(170deg,#ffcf71,#f76b8a)', '#ffd98e', '#3a1430', '#7a3c5c', '#7a1f5c', '#1f6f5c', '#2b3a8c'],
      ['Midnight Sea', 'linear-gradient(170deg,#06141f,#0b2f4a)', '#0f2a3f', '#dff3ff', '#8fb3c9', '#ffb703', '#8ecae6', '#c77dff'],
    ],
    'Fun & loud': [
      ['Bubblegum', '#ff8fc7', '#ffa6d3', '#3b0a2a', '#7a2a5c', '#5b0e91', '#0b6e4f', '#0047ab'],
      ['Arcade', '#0a0a12', '#151526', '#f5f5ff', '#9a9ac0', '#ff2bd6', '#00f5a0', '#00d9ff'],
      ['Lemonade', '#fff6a5', '#fffbd1', '#3b3200', '#7a6a10', '#e4572e', '#29a35a', '#2d7dd2'],
      ['Matrix', '#000000', '#061006', '#33ff66', '#1f9a3f', '#33ff66', '#a8ff60', '#00e5ff'],
      ['Amber Terminal', '#120c00', '#1e1500', '#ffb000', '#a57300', '#ffb000', '#ffd36b', '#ff7a00'],
      ['Vaporwave', 'linear-gradient(170deg,#2b1055,#d53a9d)', '#3c1a6b', '#ffffff', '#f0c4ff', '#00f0ff', '#fffb96', '#ff71ce'],
      ['Miami', 'linear-gradient(160deg,#00c9c8,#ff6ec7)', '#36d1cf', '#1a0b2e', '#3f2860', '#3a0ca3', '#0b6e4f', '#7a0045'],
      ['Candy Stripe', 'repeating-linear-gradient(135deg,#ffe3ec 0 24px,#ffd1dc 24px 48px)', '#fff0f5', '#4a1028', '#8a4a66', '#e0115f', '#1b998b', '#5b3cc4'],
      ['Comic', '#ffe14d', '#fff08a', '#111111', '#4d4d4d', '#e4002b', '#0077c8', '#00a651'],
      ['Blueprint', 'repeating-linear-gradient(0deg,#1b4f8a 0 1px,transparent 1px 24px),repeating-linear-gradient(90deg,#1b4f8a 0 1px,#123d6e 1px 24px)', '#164777', '#ffffff', '#b9d3f0', '#ffffff', '#bfe3ff', '#ffe08a'],
      ['Chalkboard', '#2f4a3a', '#3a5847', '#f4f1e8', '#c4cbbf', '#ffe680', '#9fe0c4', '#ffb3c6'],
      ['Coffee Shop', '#3e2723', '#4e342e', '#f3e5d8', '#c2a48f', '#ffb74d', '#a5d6a7', '#90caf9'],
      ['Pumpkin Spice', 'linear-gradient(170deg,#d35400,#7e2f0b)', '#c8530a', '#fff4e6', '#ffd2a8', '#fff4e6', '#ffe08a', '#c9f2c7'],
      ['Mint Choc Chip', '#c9f2e3', '#dcf8ee', '#3b2418', '#6b4a3a', '#5a2d1a', '#14866d', '#2f5aa8'],
      ['Grape Soda', '#4b1f6f', '#5a2a82', '#f6eaff', '#c6a7e0', '#ffcc4d', '#7ef0b8', '#ff8fd0'],
    ],
  };

  // 36 hue names, 10 degrees apart.
  const HUES = [
    'Crimson', 'Scarlet', 'Vermilion', 'Flame', 'Tangerine', 'Apricot', 'Amber', 'Marigold', 'Gold',
    'Lemon', 'Chartreuse', 'Lime', 'Clover', 'Fern', 'Emerald', 'Jade', 'Mint', 'Seafoam',
    'Teal', 'Lagoon', 'Aqua', 'Cyan', 'Sky', 'Azure', 'Cobalt', 'Sapphire', 'Royal',
    'Indigo', 'Iris', 'Violet', 'Amethyst', 'Grape', 'Orchid', 'Magenta', 'Fuchsia', 'Rose',
  ];

  // Each style turns a hue into a palette.
  const STYLES = {
    Dark: (h) => [hsl(h, 25, 11), hsl(h, 22, 17), hsl(h, 20, 94), hsl(h, 12, 65), hsl(h, 85, 62), hsl(h + 120, 60, 60), hsl(h + 220, 70, 70)],
    Light: (h) => [hsl(h, 40, 96), hsl(h, 40, 99), hsl(h, 35, 14), hsl(h, 12, 40), hsl(h, 75, 42), hsl(h + 120, 55, 32), hsl(h + 220, 60, 42)],
    Pastel: (h) => [hsl(h, 70, 88), hsl(h, 70, 92), hsl(h, 35, 22), hsl(h, 20, 40), hsl(h, 55, 40), hsl(h + 120, 45, 30), hsl(h + 220, 45, 38)],
    Bold: (h) => [hsl(h, 65, 42), hsl(h, 60, 48), hsl(h, 30, 98), hsl(h, 40, 85), hsl(0, 0, 100), hsl(h + 30, 90, 85), hsl(h - 30, 90, 88)],
    Neon: (h) => [hsl(h, 40, 5), hsl(h, 40, 10), hsl(h, 100, 92), hsl(h, 40, 62), hsl(h, 100, 58), hsl(h + 140, 100, 55), hsl(h + 200, 100, 65)],
    Midnight: (h) => [hsl(230, 30, 8), hsl(230, 25, 13), hsl(230, 15, 92), hsl(230, 12, 60), hsl(h, 80, 65), hsl(h + 60, 60, 65), hsl(h - 60, 70, 70)],
    Mono: (h) => [hsl(h, 8, 13), hsl(h, 8, 19), hsl(h, 6, 92), hsl(h, 5, 60), hsl(h, 70, 60), hsl(h, 35, 75), hsl(h, 55, 85)],
    Paper: (h) => [hsl(40, 35, 93), hsl(40, 40, 97), hsl(30, 15, 18), hsl(30, 8, 42), hsl(h, 65, 40), hsl(h + 120, 45, 32), hsl(h + 220, 50, 40)],
    Dusk: (h) => [`linear-gradient(165deg,${hsl(h, 55, 30)},${hsl(h + 50, 50, 14)})`, hsl(h + 20, 40, 24), hsl(h, 30, 96), hsl(h, 25, 75), hsl(h - 30, 100, 75), hsl(h + 140, 70, 72), hsl(h + 60, 80, 80)],
    Aurora: (h) => [`linear-gradient(150deg,${hsl(h, 70, 22)},${hsl(h + 120, 60, 16)} 60%,${hsl(h + 220, 55, 20)})`, hsl(h + 60, 40, 20), hsl(h, 40, 96), hsl(h, 20, 75), hsl(h, 100, 72), hsl(h + 120, 80, 65), hsl(h + 220, 85, 75)],
    Sunset: (h) => [`linear-gradient(170deg,${hsl(h, 85, 72)},${hsl(h + 40, 80, 58)})`, hsl(h + 15, 80, 76), hsl(h + 20, 60, 12), hsl(h + 20, 40, 28), hsl(h + 200, 70, 25), hsl(h + 130, 70, 22), hsl(h + 260, 60, 30)],
    Deep: (h) => [`radial-gradient(circle at 30% 20%,${hsl(h, 70, 26)},${hsl(h, 70, 7)})`, hsl(h, 55, 16), hsl(h, 40, 95), hsl(h, 30, 70), hsl(h, 100, 68), hsl(h + 150, 75, 62), hsl(h + 40, 95, 68)],
  };

  function makeTheme(id, name, category, p) {
    return { id, name, category, bg: p[0], surface: p[1], text: p[2], muted: p[3], focus: p[4], short: p[5], long: p[6] };
  }

  const THEMES = [];
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  for (const [cat, list] of Object.entries(CURATED)) {
    for (const t of list) THEMES.push(makeTheme(slug(t[0]), t[0], cat, t.slice(1)));
  }
  for (const [style, fn] of Object.entries(STYLES)) {
    HUES.forEach((hueName, i) => {
      const name = `${hueName} ${style}`;
      THEMES.push(makeTheme(slug(name), name, style, fn(i * 10 + 350)));
    });
  }

  const CATEGORIES = ['All', 'Favorites', ...Object.keys(CURATED), ...Object.keys(STYLES)];

  const api = { THEMES, CATEGORIES, DEFAULT_THEME: 'tomato' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PomodoroThemes = api;
})(typeof window !== 'undefined' ? window : globalThis);
