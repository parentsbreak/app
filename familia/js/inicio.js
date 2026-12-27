// App de madres (27/12/2026): el inicio. Por ahora solo confirma que la cuenta anda; pedir una niñera, lo de hoy y los
// mensajes llegan en las próximas entregas (docs/pendientes.md, "App de madres").

// El dibujo del logo, de la maqueta aprobada.
const ABRAZO_FAMILIA = `<svg class="abrazo" viewBox="0 0 250 300" aria-hidden="true">
  <circle cx="104" cy="52" r="42" fill="#DF8386"/><path d="M20 300C8 176 44 106 118 106c70 0 112 48 112 194Z" fill="#DF8386"/>
  <path d="M176 300c60-10 62-112 6-132-46-16-94 6-118 40 38-14 82-14 98 12 12 22 2 54-18 80Z" fill="#C8666B"/>
  <circle cx="118" cy="186" r="28" fill="#757CBB"/><path d="M66 300c-2-52 18-78 54-78s54 28 52 78Z" fill="#757CBB"/>
  <path d="M168 300c42-20 60-60 48-92-10 40-46 62-104 62-16 0-24 18-8 22 22 6 44 8 64 8Z" fill="#DF8386"/></svg>`;

function pantallaInicioFamilia(){
  // El nombre lo deja familia-cuenta al crear la cuenta; es solo para saludar.
  const nombre = String(sesionFamilia?.user?.user_metadata?.nombre || '').trim().split(/\s+/)[0];
  pintarFamilia(`<main>
    <section class="casa">${ABRAZO_FAMILIA}<div class="col">
      <h1>${nombre ? `Hola, ${escaparHtml(nombre)}` : 'Hola'}</h1>
      <p>Tu cuenta ya está lista.</p>
    </div></section>
    <div class="col">
      <h2>Muy pronto</h2>
      <p>Vas a poder pedir una niñera desde acá. Mientras tanto, escribinos por WhatsApp como siempre.</p>
      <button type="button" class="link" onclick="conGuardado(this, ()=>cerrarSesionFamilia())">Cerrar sesión</button>
    </div>
  </main>`);
}
