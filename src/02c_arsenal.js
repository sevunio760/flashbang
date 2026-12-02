// ===================================================================
//  АРСЕНАЛ: дополнительные модели оружия и набор ножей
//  (оружие смотрит в -Z, начало координат — рукоять)
// ===================================================================
const addMagGroup = (g, parts, x, y, z, rx) => {   // составной магазин (одна группа = одна деталь для анимации перезарядки)
  const m = new THREE.Group(); m.position.set(x, y, z); if (rx) m.rotation.x = rx;
  for (const [w, h, d, px, py, pz, prx, mat] of parts) { const b = new THREE.Mesh(geoBox(w, h, d), mat || MATS.dark); b.position.set(px, py, pz); if (prx) b.rotation.x = prx; m.add(b); }
  m.userData.isMag = true; g.add(m); return m;
};
const curvedMag = (g, w, d, n, segLen, bend, x, y, z, mat) => {   // изогнутый магазин: цепочка наклонённых секций
  const parts = []; for (let i = 0; i < n; i++) parts.push([w, segLen, d, 0, -i * segLen * 0.92, -i * i * bend, -i * 0.11, mat]);
  return addMagGroup(g, parts, x, y, z, 0);
};
const hiddenMag = g => { const m = B(g, 0.01, 0.01, 0.01, MATS.dark, 'mag', 0, 0, 0); m.visible = false; m.userData.isMag = true; g.userData.noMag = true; };
const railTeeth = (g, z0, z1, y, n, w) => { for (let i = 0; i < n; i++) B(g, w || 0.026, 0.006, 0.008, MATS.dark, 'misc', 0, y, z0 + (z1 - z0) * i / (n - 1)); };
const triggerGuard = (g, y, z, len) => { B(g, 0.006, 0.03, len, MATS.dark, 'misc', 0, y - 0.01, z); B(g, 0.006, 0.006, len, MATS.dark, 'misc', 0, y - 0.027, z + len * 0.05); B(g, 0.007, 0.022, 0.009, MATS.steel, 'misc', 0, y - 0.004, z + len * 0.1, 0.3, 0, 0); };
const lens = (g, r, x, y, z, mat) => part(g, new THREE.CylinderGeometry(r, r, 0.004, 14).rotateX(Math.PI / 2), mat || MATS.glass, 'misc', x, y, z);

// ---------- ПИСТОЛЕТЫ ----------
GUN_BUILDERS.pistol2 = (g, body, furn) => {   // «Страж .45» — классический самозарядный
  B(g, 0.03, 0.038, 0.24, body, 'body', 0, 0.084, -0.11);
  B(g, 0.028, 0.026, 0.16, body, 'body', 0, 0.05, -0.075);
  for (let i = 0; i < 7; i++) B(g, 0.034, 0.03, 0.004, MATS.dark, 'misc', 0, 0.084, -0.005 - i * 0.0095);
  for (let i = 0; i < 4; i++) B(g, 0.034, 0.03, 0.004, MATS.dark, 'misc', 0, 0.084, -0.17 - i * 0.0095);
  B(g, 0.012, 0.014, 0.02, MATS.dark, 'misc', 0, 0.109, -0.225); B(g, 0.022, 0.012, 0.02, MATS.dark, 'misc', 0, 0.108, 0.003);
  C(g, 0.011, 0.03, MATS.steel, 'misc', 0, 0.084, -0.235, 10);
  B(g, 0.034, 0.105, 0.054, furn, 'furn', 0, -0.018, 0.022, 0.18, 0, 0);
  for (let i = 0; i < 5; i++) B(g, 0.038, 0.006, 0.04, MATS.dark, 'misc', 0, -0.05 + i * 0.016, 0.028 - i * 0.0036, 0.18, 0, 0);
  B(g, 0.022, 0.014, 0.034, body, 'body', 0, 0.066, 0.02, -0.4, 0, 0);   // «хвост» рамки
  B(g, 0.01, 0.018, 0.012, MATS.steel, 'misc', 0, 0.102, 0.027, -0.5, 0, 0);   // курок
  B(g, 0.007, 0.012, 0.03, MATS.steel, 'misc', 0.019, 0.07, -0.03);      // предохранитель
  addMagGroup(g, [[0.028, 0.02, 0.046, 0, 0, 0]], 0, -0.075, 0.039, 0.18);
  triggerGuard(g, 0.035, -0.045, 0.05);
  return -0.255;
};
GUN_BUILDERS.revolver = (g, body, furn) => {   // «Громобой» — тяжёлый револьвер
  B(g, 0.032, 0.056, 0.1, body, 'body', 0, 0.056, -0.0);
  part(g, geoCyl(0.03, 0.074, 18), body, 'body', 0, 0.066, -0.075);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; C(g, 0.0075, 0.076, MATS.dark, 'misc', Math.cos(a) * 0.02, 0.066 + Math.sin(a) * 0.02, -0.075, 8); }
  C(g, 0.013, 0.24, MATS.metal, 'misc', 0, 0.078, -0.23, 14); B(g, 0.014, 0.008, 0.24, MATS.dark, 'misc', 0, 0.094, -0.23);
  B(g, 0.02, 0.024, 0.15, body, 'body', 0, 0.056, -0.2);   // подствольный кожух
  B(g, 0.006, 0.018, 0.012, MATS.red, 'misc', 0, 0.104, -0.335); B(g, 0.018, 0.01, 0.022, MATS.dark, 'misc', 0, 0.098, 0.03);
  B(g, 0.01, 0.03, 0.014, MATS.steel, 'misc', 0, 0.088, 0.052, -0.55, 0, 0);   // курок
  B(g, 0.036, 0.11, 0.058, furn, 'furn', 0, -0.022, 0.034, 0.3, 0, 0);
  triggerGuard(g, 0.03, -0.03, 0.065);
  for (let i = 0; i < 3; i++) B(g, 0.0361, 0.004, 0.056, MATS.dark, 'misc', 0, -0.0 - i * 0.026, 0.034 - i * 0.008, 0.3, 0, 0);
  hiddenMag(g); return -0.35;
};
GUN_BUILDERS.mpistol = (g, body, furn) => {   // «Шершень» — автоматический пистолет
  B(g, 0.032, 0.042, 0.2, body, 'body', 0, 0.083, -0.1);
  B(g, 0.03, 0.03, 0.17, body, 'body', 0, 0.046, -0.085);
  for (let i = 0; i < 5; i++) B(g, 0.034, 0.03, 0.005, MATS.dark, 'misc', 0, 0.083, -0.015 - i * 0.011);
  for (let i = 0; i < 3; i++) B(g, 0.012, 0.004, 0.022, MATS.dark, 'misc', 0, 0.106, -0.15 - i * 0.03);   // вентиляционные окна
  B(g, 0.036, 0.02, 0.06, body, 'body', 0, 0.092, -0.215);   // компенсатор
  for (let i = 0; i < 3; i++) B(g, 0.038, 0.006, 0.008, MATS.dark, 'misc', 0, 0.104, -0.205 - i * 0.017);
  B(g, 0.018, 0.012, 0.016, MATS.dark, 'misc', 0, 0.109, -0.012);
  B(g, 0.034, 0.1, 0.052, furn, 'furn', 0, -0.015, 0.022, 0.2, 0, 0);
  for (let i = 0; i < 4; i++) B(g, 0.037, 0.008, 0.045, MATS.dark, 'misc', 0, -0.045 + i * 0.016, 0.028 - i * 0.003, 0.2, 0, 0);
  addMagGroup(g, [[0.03, 0.1, 0.044, 0, -0.04, 0], [0.032, 0.014, 0.048, 0, -0.095, 0.006]], 0, -0.07, 0.036, 0.2);
  triggerGuard(g, 0.035, -0.055, 0.052);
  B(g, 0.008, 0.01, 0.018, MATS.steel, 'misc', 0.019, 0.074, -0.03);   // переводчик огня
  return -0.25;
};

// ---------- ПИСТОЛЕТЫ-ПУЛЕМЁТЫ ----------
GUN_BUILDERS.smg2 = (g, body, furn) => {   // «Скорпион» — компактный, с проволочным прикладом
  B(g, 0.05, 0.07, 0.28, body, 'body', 0, 0.05, -0.09);
  B(g, 0.054, 0.034, 0.18, furn, 'furn', 0, 0.012, -0.18);
  for (let i = 0; i < 5; i++) B(g, 0.058, 0.01, 0.01, MATS.dark, 'misc', 0, 0.012, -0.12 - i * 0.034);
  C(g, 0.011, 0.14, MATS.metal, 'misc', 0, 0.06, -0.36, 12); C(g, 0.016, 0.06, MATS.dark, 'misc', 0, 0.06, -0.45, 12);
  B(g, 0.022, 0.01, 0.28, MATS.dark, 'misc', 0, 0.092, -0.09); railTeeth(g, -0.2, 0.0, 0.099, 8, 0.024);
  B(g, 0.01, 0.03, 0.01, MATS.dark, 'misc', 0, 0.115, -0.3); B(g, 0.022, 0.024, 0.02, MATS.dark, 'misc', 0, 0.11, 0.02);
  curvedMag(g, 0.03, 0.05, 4, 0.05, 0.004, 0, -0.03, -0.05, MATS.dark);
  B(g, 0.034, 0.1, 0.046, furn, 'furn', 0, -0.05, 0.045, 0.3, 0, 0);
  triggerGuard(g, 0.0, -0.045, 0.06);
  for (const sx of [-1, 1]) C(g, 0.0045, 0.26, MATS.steel, 'misc', sx * 0.014, 0.04, 0.2, 6);
  B(g, 0.036, 0.08, 0.012, MATS.dark, 'misc', 0, 0.028, 0.335); B(g, 0.03, 0.04, 0.012, MATS.dark, 'misc', 0, 0.04, 0.07);
  B(g, 0.014, 0.014, 0.034, MATS.steel, 'misc', 0.034, 0.07, -0.03);
  return -0.47;
};
GUN_BUILDERS.smg3 = (g, body, furn) => {   // «Шквал» — буллпап с магазином сверху
  g.userData.hold = { r: [0, -0.05, 0.0], l: [0, -0.04, -0.19], lm: [0, 0.07, -0.02] };
  B(g, 0.07, 0.09, 0.5, body, 'body', 0, 0.03, -0.04);
  B(g, 0.06, 0.07, 0.12, body, 'body', 0, 0.035, -0.34); B(g, 0.062, 0.03, 0.22, body, 'body', 0, 0.075, -0.3, 0.12, 0, 0); B(g, 0.05, 0.04, 0.14, furn, 'furn', 0, -0.012, -0.28);
  B(g, 0.056, 0.05, 0.1, body, 'body', 0, 0.03, 0.27);
  B(g, 0.03, 0.012, 0.42, MATS.dark, 'misc', 0, 0.092, -0.02); railTeeth(g, -0.2, 0.16, 0.099, 12, 0.03);
  B(g, 0.044, 0.05, 0.11, MATS.dark, 'misc', 0, 0.128, -0.06); lens(g, 0.016, 0, 0.128, -0.118); B(g, 0.008, 0.008, 0.004, MATS.red, 'misc', 0, 0.128, -0.121);
  addMagGroup(g, [[0.044, 0.024, 0.3, 0, 0, 0, 0, stdM(0x2a3036, 0.2, 0.3, { transparent: true, opacity: 0.88 })], [0.03, 0.012, 0.26, 0, 0.016, 0, 0, MATS.brass]], 0, 0.082, -0.02, 0);
  B(g, 0.036, 0.11, 0.05, furn, 'furn', 0, -0.045, 0.01, 0.12, 0, 0);
  B(g, 0.03, 0.06, 0.05, furn, 'furn', 0, -0.03, -0.2, -0.15, 0, 0);
  triggerGuard(g, 0.0, -0.06, 0.1);
  C(g, 0.011, 0.08, MATS.metal, 'misc', 0, 0.03, -0.43, 10); C(g, 0.017, 0.03, MATS.dark, 'misc', 0, 0.03, -0.49, 10);
  B(g, 0.064, 0.11, 0.02, MATS.dark, 'misc', 0, 0.03, 0.335);
  B(g, 0.01, 0.022, 0.044, MATS.dark, 'misc', 0.037, 0.04, 0.12); B(g, 0.012, 0.012, 0.016, MATS.steel, 'misc', 0.04, 0.07, -0.1);
  return -0.5;
};

// ---------- ВИНТОВКИ ----------
GUN_BUILDERS.rifle2 = (g, body, furn) => {   // «Кобра» — надёжная классика
  g.userData.hold = { r: [0, -0.06, 0.05], l: [0, 0.015, -0.36], lm: [0, -0.2, -0.1] };
  B(g, 0.05, 0.07, 0.32, body, 'body', 0, 0.045, -0.08);
  B(g, 0.046, 0.032, 0.3, body, 'body', 0, 0.094, -0.08);
  B(g, 0.014, 0.022, 0.05, MATS.dark, 'misc', 0, 0.118, -0.18); B(g, 0.01, 0.01, 0.1, MATS.dark, 'misc', 0, 0.131, -0.2);
  B(g, 0.062, 0.056, 0.22, furn, 'furn', 0, 0.026, -0.36); B(g, 0.056, 0.034, 0.2, furn, 'furn', 0, 0.082, -0.36);
  for (let i = 0; i < 5; i++) B(g, 0.064, 0.058, 0.004, MATS.dark, 'misc', 0, 0.026, -0.27 - i * 0.04);
  C(g, 0.012, 0.22, MATS.metal, 'misc', 0, 0.105, -0.36, 10); C(g, 0.0115, 0.32, MATS.metal, 'misc', 0, 0.058, -0.62, 10);
  B(g, 0.022, 0.046, 0.034, MATS.dark, 'misc', 0, 0.09, -0.54); B(g, 0.006, 0.034, 0.008, MATS.dark, 'misc', 0, 0.128, -0.54); B(g, 0.022, 0.004, 0.012, MATS.dark, 'misc', 0, 0.147, -0.54);
  C(g, 0.017, 0.07, MATS.dark, 'misc', 0, 0.058, -0.8, 12); B(g, 0.024, 0.012, 0.04, MATS.dark, 'misc', 0, 0.07, -0.81, -0.2, 0, 0);
  curvedMag(g, 0.034, 0.058, 5, 0.044, 0.0035, 0, -0.04, -0.12, MATS.dark);
  B(g, 0.036, 0.1, 0.046, furn, 'furn', 0, -0.06, 0.05, 0.38, 0, 0);
  triggerGuard(g, 0.0, -0.03, 0.08);
  B(g, 0.04, 0.07, 0.12, body, 'body', 0, 0.045, 0.12); B(g, 0.044, 0.1, 0.3, furn, 'furn', 0, 0.01, 0.3, -0.04, 0, 0); B(g, 0.05, 0.12, 0.014, MATS.dark, 'misc', 0, 0.0, 0.455);
  B(g, 0.014, 0.014, 0.04, MATS.steel, 'misc', 0.034, 0.07, -0.12); B(g, 0.008, 0.016, 0.05, MATS.dark, 'misc', 0.03, 0.095, -0.0);
  return -0.84;
};
GUN_BUILDERS.rifle3 = (g, body, furn) => {   // «Гепард» — самозарядная марксманская
  g.userData.hold = { r: [0, -0.06, 0.05], l: [0, 0.01, -0.5], lm: [0, -0.12, -0.1] };
  B(g, 0.05, 0.07, 0.26, body, 'body', 0, 0.0, -0.04); B(g, 0.054, 0.07, 0.4, body, 'body', 0, 0.066, -0.1);
  B(g, 0.026, 0.012, 0.76, MATS.dark, 'misc', 0, 0.108, -0.28); railTeeth(g, -0.62, 0.08, 0.115, 24, 0.028);
  B(g, 0.06, 0.066, 0.5, furn, 'furn', 0, 0.052, -0.5);
  for (let i = 0; i < 6; i++) { B(g, 0.062, 0.012, 0.03, MATS.dark, 'misc', 0, 0.052, -0.34 - i * 0.07); }
  C(g, 0.012, 0.2, MATS.metal, 'misc', 0, 0.058, -0.85, 12); C(g, 0.019, 0.08, MATS.dark, 'misc', 0, 0.058, -0.97, 12);
  for (let i = 0; i < 3; i++) B(g, 0.04, 0.004, 0.01, MATS.metal, 'misc', 0, 0.058, -0.945 - i * 0.02);
  C(g, 0.026, 0.24, MATS.dark, 'misc', 0, 0.16, -0.2, 16); C(g, 0.034, 0.05, MATS.dark, 'misc', 0, 0.16, -0.34, 16); C(g, 0.03, 0.06, MATS.dark, 'misc', 0, 0.16, 0.0, 14);
  lens(g, 0.03, 0, 0.16, -0.366); lens(g, 0.022, 0, 0.16, 0.032); B(g, 0.018, 0.02, 0.03, MATS.dark, 'misc', 0, 0.188, -0.2);
  B(g, 0.02, 0.05, 0.03, MATS.metal, 'misc', 0, 0.126, -0.26); B(g, 0.02, 0.05, 0.03, MATS.metal, 'misc', 0, 0.126, -0.1);
  addMagGroup(g, [[0.034, 0.13, 0.06, 0, -0.065, 0]], 0, -0.055, -0.12, 0.08);
  B(g, 0.036, 0.1, 0.046, furn, 'furn', 0, -0.07, 0.045, 0.32, 0, 0); triggerGuard(g, 0.0, -0.03, 0.08);
  B(g, 0.04, 0.022, 0.32, furn, 'furn', 0, 0.056, 0.3); B(g, 0.04, 0.022, 0.22, furn, 'furn', 0, -0.045, 0.25, 0.32, 0, 0); B(g, 0.04, 0.03, 0.1, furn, 'furn', 0, 0.085, 0.3);
  B(g, 0.046, 0.13, 0.02, MATS.dark, 'misc', 0, 0.006, 0.47);
  B(g, 0.014, 0.014, 0.034, MATS.steel, 'misc', 0.034, 0.075, -0.04);
  return -1.0;
};
GUN_BUILDERS.lmg = (g, body, furn) => {   // «Бастион» — ленточный пулемёт
  g.userData.hold = { r: [0, -0.07, 0.05], l: [0, 0.02, -0.52], lm: [0, -0.2, -0.1] };
  B(g, 0.06, 0.09, 0.46, body, 'body', 0, 0.04, -0.1); B(g, 0.058, 0.03, 0.3, body, 'body', 0, 0.11, -0.1);
  B(g, 0.03, 0.012, 0.42, MATS.dark, 'misc', 0, 0.13, -0.1); railTeeth(g, -0.28, 0.06, 0.137, 10, 0.03);
  B(g, 0.07, 0.08, 0.3, furn, 'furn', 0, 0.045, -0.5);
  for (let i = 0; i < 5; i++) B(g, 0.072, 0.012, 0.02, MATS.dark, 'misc', 0, 0.075, -0.4 - i * 0.05);
  C(g, 0.027, 0.3, MATS.dark, 'misc', 0, 0.062, -0.88, 14); for (let i = 0; i < 6; i++) B(g, 0.03, 0.008, 0.012, MATS.metal, 'misc', 0, 0.092, -0.76 - i * 0.04);
  C(g, 0.014, 0.1, MATS.metal, 'misc', 0, 0.062, -1.1, 12); C(g, 0.021, 0.07, MATS.dark, 'misc', 0, 0.062, -1.12, 12);
  B(g, 0.012, 0.012, 0.2, MATS.metal, 'misc', 0, 0.16, -0.72); B(g, 0.012, 0.05, 0.012, MATS.metal, 'misc', 0, 0.135, -0.63); B(g, 0.012, 0.05, 0.012, MATS.metal, 'misc', 0, 0.135, -0.81);
  for (const sx of [-1, 1]) B(g, 0.008, 0.01, 0.3, MATS.steel, 'misc', sx * 0.04, 0.012, -0.55);   // сошки сложены
  B(g, 0.07, 0.02, 0.1, MATS.steel, 'misc', 0, 0.0, -0.04);
  addMagGroup(g, [[0.09, 0.11, 0.15, 0, -0.06, 0], [0.092, 0.012, 0.152, 0, -0.005, 0, 0, body], [0.07, 0.012, 0.13, 0, 0.012, 0, 0, MATS.brass]], 0, -0.03, -0.1, 0);
  B(g, 0.04, 0.1, 0.05, furn, 'furn', 0, -0.07, 0.05, 0.3, 0, 0); triggerGuard(g, 0.0, -0.01, 0.1);
  B(g, 0.05, 0.12, 0.3, furn, 'furn', 0, 0.0, 0.3); B(g, 0.054, 0.13, 0.02, MATS.dark, 'misc', 0, 0.0, 0.46);
  B(g, 0.016, 0.02, 0.04, MATS.steel, 'misc', 0.04, 0.09, -0.05);
  return -1.15;
};

// ---------- СНАЙПЕРСКИЕ ----------
GUN_BUILDERS.sniper2 = (g, body, furn) => {   // «Ястреб» — самозарядная, шасси
  g.userData.hold = { r: [0, -0.06, 0.05], l: [0, 0.0, -0.46], lm: [0, -0.1, -0.06] };
  B(g, 0.054, 0.08, 0.38, body, 'body', 0, 0.05, -0.06);
  B(g, 0.052, 0.07, 0.52, furn, 'furn', 0, 0.03, -0.52);
  for (let i = 0; i < 6; i++) { B(g, 0.054, 0.012, 0.016, MATS.dark, 'misc', 0, 0.03, -0.34 - i * 0.075); B(g, 0.012, 0.03, 0.016, MATS.dark, 'misc', 0.027, 0.03, -0.34 - i * 0.075); }
  C(g, 0.013, 0.28, MATS.metal, 'misc', 0, 0.062, -0.92, 12); C(g, 0.022, 0.1, MATS.dark, 'misc', 0, 0.062, -1.11, 12);
  for (let i = 0; i < 4; i++) B(g, 0.03, 0.005, 0.012, MATS.metal, 'misc', 0, 0.062, -1.08 - i * 0.02);
  C(g, 0.031, 0.42, MATS.dark, 'misc', 0, 0.152, -0.1, 18); C(g, 0.046, 0.09, MATS.dark, 'misc', 0, 0.152, -0.34, 18); C(g, 0.036, 0.07, MATS.dark, 'misc', 0, 0.152, 0.14, 16);
  lens(g, 0.044, 0, 0.152, -0.386); lens(g, 0.028, 0, 0.152, 0.176); B(g, 0.03, 0.026, 0.03, MATS.dark, 'misc', 0, 0.182, -0.12); B(g, 0.02, 0.02, 0.03, MATS.dark, 'misc', 0.04, 0.152, -0.12);
  B(g, 0.018, 0.06, 0.04, MATS.metal, 'misc', 0, 0.1, -0.24); B(g, 0.018, 0.06, 0.04, MATS.metal, 'misc', 0, 0.1, 0.04);
  addMagGroup(g, [[0.034, 0.1, 0.07, 0, -0.05, 0]], 0, -0.03, -0.08, 0.1);
  B(g, 0.036, 0.1, 0.046, furn, 'furn', 0, -0.065, 0.05, 0.32, 0, 0); triggerGuard(g, 0.0, -0.025, 0.08);
  B(g, 0.05, 0.14, 0.34, furn, 'furn', 0, 0.0, 0.3, 0.02, 0, 0); B(g, 0.05, 0.04, 0.17, furn, 'furn', 0, 0.082, 0.32); B(g, 0.054, 0.15, 0.02, MATS.dark, 'misc', 0, 0.0, 0.48);
  for (const sx of [-1, 1]) B(g, 0.01, 0.012, 0.22, MATS.steel, 'misc', sx * 0.034, 0.0, -0.68);
  B(g, 0.034, 0.014, 0.014, MATS.steel, 'misc', 0.042, 0.07, -0.02); part(g, new THREE.SphereGeometry(0.012, 8, 6), MATS.steel, 'misc', 0.062, 0.07, -0.02);
  return -1.17;
};

// ---------- ДРОБОВИКИ ----------
GUN_BUILDERS.shotgun2 = (g, body, furn) => {   // «Картечь» — самозарядный тактический
  g.userData.hold = { r: [0, -0.06, 0.045], l: [0, 0.005, -0.34], lm: [0, -0.1, 0.0] };
  B(g, 0.056, 0.09, 0.3, body, 'body', 0, 0.05, -0.02);
  B(g, 0.022, 0.01, 0.3, MATS.dark, 'misc', 0, 0.1, -0.02); railTeeth(g, -0.14, 0.1, 0.106, 8, 0.024);
  C(g, 0.019, 0.64, MATS.metal, 'misc', 0, 0.072, -0.5, 14); C(g, 0.018, 0.5, MATS.dark, 'misc', 0, 0.024, -0.47, 14); C(g, 0.022, 0.025, MATS.steel, 'misc', 0, 0.024, -0.74, 14);
  B(g, 0.024, 0.008, 0.36, MATS.dark, 'misc', 0, 0.094, -0.5); for (let i = 0; i < 8; i++) B(g, 0.026, 0.004, 0.014, MATS.metal, 'misc', 0, 0.098, -0.34 - i * 0.04);
  B(g, 0.058, 0.056, 0.24, furn, 'furn', 0, 0.025, -0.32); for (let i = 0; i < 6; i++) B(g, 0.06, 0.058, 0.006, MATS.dark, 'misc', 0, 0.025, -0.22 - i * 0.034);
  B(g, 0.008, 0.026, 0.01, MATS.dark, 'misc', 0, 0.104, -0.8); B(g, 0.024, 0.016, 0.018, MATS.dark, 'misc', 0, 0.114, 0.08);
  for (let i = 0; i < 6; i++) { const sh = part(g, new THREE.CylinderGeometry(0.0078, 0.0078, 0.046, 8), MATS.red, 'misc', 0.034, 0.045, 0.1 - i * 0.02); sh.rotation.z = 0; part(g, new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), MATS.brass, 'misc', 0.034, 0.02, 0.1 - i * 0.02); }
  B(g, 0.01, 0.1, 0.14, MATS.dark, 'misc', 0.03, 0.045, 0.06);
  B(g, 0.036, 0.1, 0.046, furn, 'furn', 0, -0.065, 0.04, 0.3, 0, 0); triggerGuard(g, 0.0, -0.025, 0.07);
  B(g, 0.046, 0.11, 0.28, furn, 'furn', 0, 0.0, 0.28, 0.04, 0, 0); B(g, 0.05, 0.12, 0.022, MATS.dark, 'misc', 0, 0.0, 0.43);
  B(g, 0.012, 0.016, 0.034, MATS.steel, 'misc', 0.034, 0.075, -0.06);
  hiddenMag(g); return -0.8;
};

// ---------- НОЖИ ----------
// пластина клинка: точки в (вперёд, вверх), толщина th
function bladeMesh(g, pts, th, mat, role, y0, z0) {
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelSegments: 1, curveSegments: 1 }); geo.translate(0, 0, -th / 2);
  const m = new THREE.Mesh(geo, mat); m.rotation.y = Math.PI / 2; m.position.set(0, y0 || 0, z0 || 0); m.userData.role = role || 'body'; g.add(m); return m;
}
const knifeHandle = (g, len, w, h, z, furn, grooves) => {
  B(g, w, h, len, furn, 'furn', 0, -0.004, z + len / 2);
  for (let i = 0; i < (grooves || 0); i++) B(g, w + 0.002, h + 0.002, 0.004, MATS.dark, 'misc', 0, -0.004, z + 0.012 + i * (len - 0.024) / Math.max(1, grooves - 1));
};
const pommel = (g, z, r) => part(g, new THREE.SphereGeometry(r || 0.014, 10, 8), MATS.steel, 'misc', 0, -0.004, z);
const guardBar = (g, w, h, d, z, mat) => B(g, w, h, d, mat || MATS.steel, 'misc', 0, 0, z);
const fuller = (g, z0, z1, y) => B(g, 0.0112, 0.004, z1 - z0, MATS.dark, 'misc', 0, y, (z0 + z1) / 2);

GUN_BUILDERS.bayonet = (g, body, furn) => {
  bladeMesh(g, [[0, 0.019], [0.15, 0.019], [0.2, 0.015], [0.25, 0.003], [0.268, -0.003], [0.22, -0.013], [0, -0.019]], 0.0055, MATS.blade);
  fuller(g, -0.19, -0.03, 0.004); for (let i = 0; i < 7; i++) B(g, 0.004, 0.004, 0.012, MATS.dark, 'misc', 0, 0.02, -0.03 - i * 0.014);   // пила
  guardBar(g, 0.012, 0.05, 0.012, 0.0); part(g, new THREE.TorusGeometry(0.013, 0.003, 6, 14), MATS.steel, 'misc', 0, -0.03, 0.004).rotation.y = Math.PI / 2;
  knifeHandle(g, 0.115, 0.024, 0.034, 0.01, furn, 7); pommel(g, 0.13, 0.015);
  return -0.3;
};
GUN_BUILDERS.karambit = (g, body, furn) => {
  bladeMesh(g, [[0.0, 0.013], [0.06, 0.022], [0.12, 0.022], [0.17, 0.011], [0.205, -0.012], [0.222, -0.05], [0.185, -0.032], [0.14, -0.012], [0.1, -0.004], [0.0, -0.005]], 0.0045, MATS.blade, 'body', 0.0, 0.0);
  B(g, 0.014, 0.022, 0.03, MATS.steel, 'misc', 0, 0.004, 0.005);
  knifeHandle(g, 0.1, 0.022, 0.034, 0.015, furn, 5);
  const ring = part(g, new THREE.TorusGeometry(0.022, 0.0045, 8, 20), MATS.steel, 'misc', 0, -0.016, 0.125); ring.rotation.y = Math.PI / 2;
  return -0.22;
};
GUN_BUILDERS.butterfly = (g, body, furn) => {
  bladeMesh(g, [[0, 0.014], [0.14, 0.014], [0.2, 0.004], [0.212, -0.001], [0.19, -0.009], [0.16, -0.013], [0, -0.014]], 0.0042, MATS.blade);
  for (const sx of [-1, 1]) { B(g, 0.009, 0.026, 0.135, furn, 'furn', sx * 0.0115, -0.004, 0.075); B(g, 0.0095, 0.028, 0.012, MATS.steel, 'misc', sx * 0.0115, -0.004, 0.14); }
  for (const z of [0.004, 0.13]) B(g, 0.036, 0.007, 0.007, MATS.brass, 'misc', 0, -0.004, z);
  B(g, 0.014, 0.022, 0.03, MATS.steel, 'misc', 0, 0.0, 0.01); B(g, 0.032, 0.014, 0.02, MATS.dark, 'misc', 0, 0.017, 0.08);
  return -0.22;
};
GUN_BUILDERS.flip = (g, body, furn) => {
  bladeMesh(g, [[0, 0.019], [0.12, 0.021], [0.19, 0.013], [0.225, -0.004], [0.15, -0.012], [0.08, -0.016], [0, -0.015]], 0.0045, MATS.blade);
  fuller(g, -0.15, -0.03, 0.007); part(g, new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 8).rotateZ(Math.PI / 2), MATS.steel, 'misc', 0, 0.019, -0.008);
  B(g, 0.026, 0.04, 0.02, MATS.steel, 'misc', 0, -0.002, 0.004);
  knifeHandle(g, 0.115, 0.024, 0.036, 0.012, furn, 0);
  B(g, 0.006, 0.014, 0.05, MATS.steel, 'misc', 0.015, 0.012, 0.09); B(g, 0.026, 0.01, 0.012, MATS.steel, 'misc', 0, -0.004, 0.127);
  for (let i = 0; i < 5; i++) B(g, 0.026, 0.037, 0.004, MATS.dark, 'misc', 0, -0.004, 0.034 + i * 0.016);
  return -0.23;
};
GUN_BUILDERS.gut = (g, body, furn) => {
  bladeMesh(g, [[0, 0.012], [0.052, 0.012], [0.062, 0.001], [0.074, 0.012], [0.15, 0.015], [0.2, 0.008], [0.222, -0.012], [0.19, -0.026], [0.12, -0.032], [0.05, -0.027], [0, -0.021]], 0.0048, MATS.blade);
  guardBar(g, 0.012, 0.03, 0.01, 0.0); knifeHandle(g, 0.12, 0.024, 0.042, 0.006, furn, 4); B(g, 0.026, 0.044, 0.014, MATS.steel, 'misc', 0, -0.004, 0.132);
  return -0.23;
};
GUN_BUILDERS.hunter = (g, body, furn) => {
  bladeMesh(g, [[0, 0.024], [0.15, 0.024], [0.2, 0.019], [0.262, 0.004], [0.278, -0.004], [0.22, -0.024], [0, -0.028]], 0.0065, MATS.blade);
  fuller(g, -0.2, -0.03, 0.005); fuller(g, -0.2, -0.03, -0.003);
  B(g, 0.014, 0.062, 0.014, MATS.brass, 'misc', 0, 0.0, 0.0); B(g, 0.01, 0.016, 0.016, MATS.brass, 'misc', 0, 0.04, -0.012);
  knifeHandle(g, 0.125, 0.026, 0.044, 0.01, furn, 0); for (let i = 0; i < 3; i++) B(g, 0.028, 0.002, 0.108, MATS.dark, 'misc', 0, -0.016 + i * 0.011, 0.075);
  B(g, 0.028, 0.048, 0.014, MATS.brass, 'misc', 0, -0.004, 0.14);
  return -0.3;
};
GUN_BUILDERS.stiletto = (g, body, furn) => {
  bladeMesh(g, [[0, 0.01], [0.15, 0.009], [0.255, 0.001], [0.27, 0.0], [0.255, -0.001], [0.15, -0.009], [0, -0.01]], 0.0065, MATS.blade);
  fuller(g, -0.2, -0.02, 0.0); B(g, 0.01, 0.05, 0.008, MATS.steel, 'misc', 0, 0, -0.002); part(g, new THREE.SphereGeometry(0.008, 8, 6), MATS.steel, 'misc', 0, 0.026, 0.0); part(g, new THREE.SphereGeometry(0.008, 8, 6), MATS.steel, 'misc', 0, -0.026, 0.0);
  C(g, 0.0095, 0.115, furn, 'furn', 0, -0.0, 0.065, 10); for (let i = 0; i < 5; i++) C(g, 0.0108, 0.004, MATS.brass, 'misc', 0, 0, 0.02 + i * 0.022, 10);
  pommel(g, 0.128, 0.011);
  return -0.28;
};
GUN_BUILDERS.kukri = (g, body, furn) => {
  g.userData.vmScale = 1.75;
  bladeMesh(g, [[0, 0.014], [0.07, 0.019], [0.14, 0.033], [0.21, 0.046], [0.262, 0.03], [0.285, -0.008], [0.2, -0.034], [0.12, -0.03], [0.05, -0.02], [0, -0.016]], 0.0075, MATS.blade);
  B(g, 0.0112, 0.005, 0.1, MATS.dark, 'misc', 0, 0.01, -0.1);
  guardBar(g, 0.014, 0.046, 0.014, 0.0, MATS.brass); knifeHandle(g, 0.135, 0.027, 0.046, 0.01, furn, 0);
  for (let i = 0; i < 4; i++) B(g, 0.029, 0.048, 0.005, MATS.dark, 'misc', 0, -0.004, 0.03 + i * 0.03);
  B(g, 0.03, 0.054, 0.016, MATS.brass, 'misc', 0, -0.004, 0.152);
  return -0.3;
};

GUN_BUILDERS.tanto = (g, body, furn) => {
  bladeMesh(g, [[0, 0.019], [0.19, 0.019], [0.248, -0.003], [0.205, -0.014], [0, -0.016]], 0.005, MATS.blade);
  B(g, 0.0112, 0.003, 0.16, MATS.dark, 'misc', 0, -0.006, -0.1);   // линия закалки
  B(g, 0.014, 0.044, 0.01, MATS.brass, 'misc', 0, 0.0, 0.0); knifeHandle(g, 0.12, 0.022, 0.034, 0.006, furn, 6); B(g, 0.024, 0.038, 0.01, MATS.brass, 'misc', 0, -0.004, 0.13);
  return -0.26;
};
GUN_BUILDERS.falchion = (g, body, furn) => {
  g.userData.vmScale = 1.7;
  bladeMesh(g, [[0, 0.016], [0.1, 0.022], [0.2, 0.036], [0.27, 0.037], [0.305, 0.02], [0.31, -0.002], [0.2, -0.022], [0.1, -0.02], [0, -0.016]], 0.006, MATS.blade);
  B(g, 0.0112, 0.005, 0.22, MATS.dark, 'misc', 0, 0.012, -0.14); B(g, 0.014, 0.05, 0.014, MATS.brass, 'misc', 0, 0.0, 0.0);
  knifeHandle(g, 0.125, 0.025, 0.04, 0.008, furn, 0); for (let i = 0; i < 4; i++) B(g, 0.027, 0.042, 0.004, MATS.brass, 'misc', 0, -0.004, 0.03 + i * 0.03); pommel(g, 0.14, 0.016);
  return -0.32;
};
GUN_BUILDERS.pushdagger = (g, body, furn) => {
  bladeMesh(g, [[0, 0.017], [0.11, 0.008], [0.155, 0.0], [0.11, -0.008], [0, -0.017]], 0.006, MATS.blade, 'body', 0, 0.045);
  B(g, 0.075, 0.03, 0.036, furn, 'furn', 0, 0.0, 0.065);   // поперечная рукоять
  for (const sx of [-1, 1]) B(g, 0.01, 0.034, 0.04, MATS.steel, 'misc', sx * 0.038, 0.0, 0.065);
  B(g, 0.03, 0.022, 0.012, MATS.steel, 'misc', 0, 0.0, 0.04);
  return -0.12;
};
GUN_BUILDERS.kris = (g, body, furn) => {
  bladeMesh(g, [[0, 0.014], [0.05, 0.02], [0.09, 0.012], [0.13, 0.022], [0.17, 0.012], [0.21, 0.02], [0.25, 0.01], [0.275, 0.0], [0.23, -0.012], [0.2, -0.006], [0.17, -0.016], [0.13, -0.008], [0.1, -0.018], [0.06, -0.01], [0.03, -0.018], [0, -0.012]], 0.0055, MATS.blade);
  B(g, 0.014, 0.034, 0.022, MATS.steel, 'misc', 0, 0.0, 0.004);
  B(g, 0.024, 0.036, 0.07, furn, 'furn', 0, -0.012, 0.058, -0.1, 0, 0); B(g, 0.026, 0.05, 0.03, furn, 'furn', 0, -0.026, 0.11, 0.35, 0, 0); pommel(g, 0.135, 0.012);
  return -0.28;
};
GUN_BUILDERS.tomahawk = (g, body, furn) => {
  g.userData.vmScale = 1.6;
  bladeMesh(g, [[0, 0.024], [0.035, 0.024], [0.09, 0.072], [0.102, 0.0], [0.09, -0.062], [0.035, -0.024], [0, -0.024]], 0.011, MATS.blade, 'body', 0.012, 0.02);
  B(g, 0.012, 0.022, 0.05, MATS.steel, 'misc', 0, 0.012, 0.055);   // обух-шип
  B(g, 0.024, 0.026, 0.33, furn, 'furn', 0, 0.0, 0.17); for (let i = 0; i < 4; i++) B(g, 0.026, 0.028, 0.006, MATS.dark, 'misc', 0, 0.0, 0.1 + i * 0.045);
  B(g, 0.028, 0.032, 0.02, MATS.dark, 'misc', 0, 0.0, 0.34);
  return -0.1;
};
GUN_BUILDERS.trench = (g, body, furn) => {
  bladeMesh(g, [[0, 0.013], [0.15, 0.013], [0.205, 0.001], [0.15, -0.012], [0, -0.012]], 0.0055, MATS.blade);
  fuller(g, -0.13, -0.02, 0.003);
  B(g, 0.024, 0.036, 0.1, furn, 'furn', 0, -0.004, 0.062);
  B(g, 0.032, 0.006, 0.105, MATS.brass, 'misc', 0, -0.04, 0.062); B(g, 0.032, 0.034, 0.007, MATS.brass, 'misc', 0, -0.022, 0.012); B(g, 0.032, 0.034, 0.007, MATS.brass, 'misc', 0, -0.022, 0.112);
  for (let i = 0; i < 4; i++) part(g, new THREE.SphereGeometry(0.0095, 8, 6), MATS.brass, 'misc', 0, -0.04, 0.025 + i * 0.026);
  part(g, new THREE.ConeGeometry(0.014, 0.04, 8).rotateX(Math.PI / 2), MATS.steel, 'misc', 0, -0.004, 0.14);
  return -0.22;
};
GUN_BUILDERS.machete = (g, body, furn) => {
  g.userData.vmScale = 1.55;
  bladeMesh(g, [[0, 0.018], [0.2, 0.02], [0.3, 0.03], [0.345, 0.002], [0.3, -0.02], [0.2, -0.02], [0, -0.018]], 0.0055, MATS.blade);
  B(g, 0.0112, 0.004, 0.26, MATS.dark, 'misc', 0, 0.012, -0.17);
  knifeHandle(g, 0.125, 0.024, 0.04, 0.0, furn, 0); for (let i = 0; i < 3; i++) C(g, 0.0035, 0.03, MATS.steel, 'misc', 0, -0.004, 0.025 + i * 0.04, 8).rotation.set(0, 0, Math.PI / 2);
  B(g, 0.026, 0.044, 0.012, MATS.dark, 'misc', 0, -0.004, 0.135);
  return -0.35;
};
