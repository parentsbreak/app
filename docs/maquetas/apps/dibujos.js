const TRAZOS = {
  casa: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', msj: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>',
  guia: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19"/>', yo: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>',
  familia: '<circle cx="8.5" cy="7.5" r="3.5"/><circle cx="17" cy="11" r="2.5"/><path d="M2.5 20c.5-4 2.7-6.5 6-6.5 2 0 3.7 1 4.7 2.7M13 20c.3-2.5 1.7-4 4-4s3.7 1.5 4 4"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>', campana: '<path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 19.5a2 2 0 0 0 4 0"/>',
  atras: '<path d="M14.5 5 8 12l6.5 7"/>', va: '<path d="m9 5 7 7-7 7"/>', enviar: '<path d="M12 19V5M6 11l6-6 6 6"/>', mapa: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  hoja: '<path d="M6 3.5h8l4 4v13H6zM9 11h6M9 15h6"/>', ayuda: '<path d="M12 4 21 19.5H3zM12 10v4.5M12 17v.1"/>', auto: '<path d="M4 16v-3.5l2-5A2 2 0 0 1 8 6h8a2 2 0 0 1 2 1.5l2 5V16zM4 12.5h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 2.8 2.7L16 9.5"/>', reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', corazon: '<path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"/>', banco: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M7 15h3"/>', papel: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 8.5h5M9.5 12.5h5"/>', tel: '<path d="M6 4h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>', repetir: '<path d="M5 11a7 7 0 0 1 12-4l2 2M19 4.5V9h-4.5M19 13a7 7 0 0 1-12 4l-2-2M5 19.5V15h4.5"/>', candado: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};
const ico = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;

// Personas con la forma del logo: cabeza redonda y cuerpo de una sola curva.
const persona = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-17 0C-19-30-9-42 0-42S19-30 17 0Z" fill="${c}"/><circle cy="-57" r="13" fill="${c}"/></g>`;

// La cuadra del sitting de hoy: la niñera camina, entra y se prende la ventana.
function escena(){
  const p = hoy.paso;
  return `<svg class="escena" viewBox="0 0 390 176" aria-hidden="true">
    <circle cx="66" cy="42" r="19" fill="#F6C9A9"/>
    <path d="M-600 138H0C50 112 104 118 150 128s88 2 116-6 90-8 124 4h600v50H-600Z" fill="#4A5196"/>
    <g fill="#434A8E"><circle cx="130" cy="98" r="23"/><circle cx="154" cy="107" r="17"/><path d="M127 112h7v34h-7z"/></g>
    <path d="M232 74 300 24l68 50v76H232Z" fill="#F3EFF8"/><path d="M300 24 368 74v76h-34V50Z" fill="#DAD6EA"/>
    <path d="M220 80 300 20l80 60-8 9-72-54-72 54Z" fill="#DF8386"/>
    <rect class="luz" x="286" y="80" width="66" height="50" rx="8" fill="${p >= 2 ? '#FFD59A' : '#8E93CB'}"/>
    <g class="den" style="opacity:${p >= 2 ? 1 : 0}"><g clip-path="url(#ven)">${persona(309, 134, .62, '#B8555A')}${persona(333, 134, .42, '#565DA6')}</g></g>
    <clipPath id="ven"><rect x="286" y="80" width="66" height="50" rx="8"/></clipPath>
    <path d="M317.5 80v50" stroke="#F3EFF8" stroke-width="3" style="opacity:${p >= 2 ? 0 : 1}"/>
    <path d="M246 150v-42a14 14 0 0 1 28 0v42Z" fill="#B8555A"/><circle cx="268" cy="126" r="2.3" fill="#F9E2DF"/>
    <path d="M-600 148h1590v29H-600Z" fill="#3B4184"/>
    <g class="fue" style="opacity:${p >= 2 ? 0 : 1}"><g class="va" style="transform:translateX(${[52, 190, 254, 254][p]}px)">${persona(0, 156, .84, '#F2A5A7')}</g></g>
  </svg>`;
}
const abrazo = (c = 'abr') => `<svg class="${c}" viewBox="0 0 250 300" aria-hidden="true">
  <circle cx="104" cy="52" r="42" fill="#DF8386"/><path d="M20 300C8 176 44 106 118 106c70 0 112 48 112 194Z" fill="#DF8386"/>
  <path d="M176 300c60-10 62-112 6-132-46-16-94 6-118 40 38-14 82-14 98 12 12 22 2 54-18 80Z" fill="#C8666B"/>
  <circle cx="118" cy="186" r="28" fill="#757CBB"/><path d="M66 300c-2-52 18-78 54-78s54 28 52 78Z" fill="#757CBB"/>
  <path d="M168 300c42-20 60-60 48-92-10 40-46 62-104 62-16 0-24 18-8 22 22 6 44 8 64 8Z" fill="#DF8386"/></svg>`;

const GENTE = { Ana: ['#D9DBF2', '#5A3A2E', '#EFBE9E', '#757CBB', 0], Sofia: ['#FBDFD6', '#2F2430', '#C98F6B', '#DF8386', 1], Martina: ['#DCEBE0', '#B9763F', '#F3CDB3', '#4F8A66', 2], Juana: ['#FBE3E4', '#7A4A2C', '#F1C6A8', '#DF8386', 2], Tomas: ['#E1E3F5', '#4A3227', '#EDBD9C', '#565DA6', 3] };
const PELO = [
  c => [`<path d="M26 78c-8-40 0-60 24-60s32 20 24 60Z" fill="${c}"/>`, `<path d="M32 44c2-16 10-20 18-20s17 4 18 20c-10-2-18-6-22-13-3 7-8 11-14 13Z" fill="${c}"/>`],
  c => [`<circle cx="50" cy="14" r="10" fill="${c}"/><circle cx="50" cy="38" r="22" fill="${c}"/>`, `<path d="M31 42c1-13 9-19 19-19s18 6 19 19c-8-8-30-8-38 0Z" fill="${c}"/>`],
  c => [`<path d="M27 60c-4-28 6-42 23-42s27 14 23 42Z" fill="${c}"/>`, `<path d="M32 45c0-14 8-21 18-21s18 7 18 21c-6-3-9-7-11-12-6 7-15 11-25 12Z" fill="${c}"/>`],
  c => [`<circle cx="50" cy="37" r="20" fill="${c}"/>`, `<path d="M32 42c0-13 7-19 18-19s18 6 18 19c-4-6-8-8-14-8s-16 1-22 8Z" fill="${c}"/>`],
];
function cara(n, t, extra = ''){
  const [f, p, s, r, k] = GENTE[n], [a, b] = PELO[k](p);
  return `<svg ${t ? `class="cara" width="${t}" height="${t}"` : ''} ${extra} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${f}"/>${a}
    <path d="M18 100c2-20 14-27 32-27s30 7 32 27Z" fill="${r}"/><path d="M43 58h14v14c0 9-14 9-14 0Z" fill="${s}"/><path d="M43 62c4 4 10 4 14 0v5c-4 4-10 4-14 0Z" fill="#000" opacity=".1"/><ellipse cx="50" cy="46" rx="17" ry="20" fill="${s}"/>${b}
    <circle cx="43.5" cy="48" r="1.9" fill="#2B2942"/><circle cx="56.5" cy="48" r="1.9" fill="#2B2942"/><path d="M44 56c3 3.5 9 3.5 12 0" fill="none" stroke="#2B2942" stroke-width="1.7" stroke-linecap="round"/></svg>`;
}
