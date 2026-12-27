// App de madres (27/12/2026): arranque, siempre último en familia/index.html. Orden: link del equipo, sesión, cuenta
// activa, inicio.

async function bootFamilia(){
  if(!sbf){ mostrarErrorFamilia(); return; }
  try{
    // No se repinta ante los eventos que no cambian quién está adentro (regla del panel, 22/09/2026): borraría lo que se
    // esté escribiendo. Solo si la sesión se cerró, vencida o desde otra pestaña.
    sbf.auth.onAuthStateChange((evento, sesion) => {
      const estabaAdentro = !!sesionFamilia;
      sesionFamilia = sesion;
      if(evento === 'SIGNED_OUT' && estabaAdentro) pantallaEntrarFamilia();
    });
    const token = new URLSearchParams(location.search).get('i');
    await (token ? pantallaLinkFamilia(token) : arrancarFamilia());
  }catch(e){
    console.error('[arranque]', e);
    mostrarErrorFamilia();
  }
}

async function arrancarFamilia(){
  if(!haySesionFamiliaGuardada()){ pantallaEntrarFamilia(); return; }
  mostrarCargaFamilia();
  const { data, error } = await sbf.auth.getSession();
  sesionFamilia = data?.session || null;
  if(sesionFamilia){ await seguirConSesionFamilia(); return; }
  // Vencida y sin conexión para renovarla: no es que no tenga cuenta.
  if(error && esErrorDeRedFamilia(error)) mostrarErrorFamilia();
  else pantallaEntrarFamilia();
}

// familia_activar_app anota el primer ingreso (una sola vez) y da null si la cuenta no es de una familia o está de baja.
async function seguirConSesionFamilia(){
  mostrarCargaFamilia();
  let activada, error;
  try{ ({ data: activada, error } = await sbf.rpc('familia_activar_app')); }catch(e){ error = e; }
  if(error){ console.error('[familia_activar_app]', error); mostrarErrorFamilia(); return; }
  if(!activada){ pantallaFamiliaInactiva(); return; }
  pantallaInicioFamilia();
}

bootFamilia();
