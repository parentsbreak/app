// Simulación de las RPC de la app de madres (27/12/2026), con las mismas reglas que supabase/migraciones/20261231_pedidos_familia.sql.
// abrirAppFamilia las registra en estado.rpc; un test las pisa o las hace fallar con estado.fallar. Datos inventados.
const { errorRpc, fechaMontevideo, sumarDias } = require('./rpc-ninera');

const CHICOS = [{ id: 'c1000000-0000-4000-8000-000000000001', nombre: 'Juana', edad: 3 }, { id: 'c1000000-0000-4000-8000-000000000002', nombre: 'Tomás', edad: 6 }];
const CONOCIDAS = [{ id: 'd1000000-0000-4000-8000-000000000001', nombre: 'Ana', veces: 6 }, { id: 'd1000000-0000-4000-8000-000000000002', nombre: 'Martina', veces: 1 }];

// Lo que devuelve familia_inicio(). El reloj de los tests: domingo 04/10/2026, 12:00.
function inicioFamilia(cambios = {}) {
  return { hoy: '2026-10-04', chicos: CHICOS, conocidas: CONOCIDAS, proximos: [], pedidos: [], ultimo: null, ...cambios };
}

function rpcFamilia(estado, { ahora }) {
  const exigirActiva = () => { if (!estado.familiaActiva) throw errorRpc('no_autorizada'); };
  return {
    familia_activar_app: () => estado.familiaActiva ? '2026-10-04T15:00:00+00:00' : null,
    familia_inicio: () => estado.familiaActiva ? structuredClone(estado.familia) : null,
    familia_pedir: ({ p_id, p_pedido: p }) => {
      exigirActiva();
      const { pedidos, chicos, conocidas } = estado.familia, hoy = fechaMontevideo(ahora);
      const huella = JSON.stringify(p), previo = estado.enviosFamilia[p_id];
      if (previo) {
        if (previo.cancelado) throw errorRpc('cancelado');
        if (previo.huella !== huella) throw errorRpc('ya_enviado');
        return p_id;
      }
      const hora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Montevideo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ahora));
      if (!['puntual', 'fijo', 'traslado'].includes(p.tipo)) throw errorRpc('tipo');
      if (!p.hora_inicio) throw errorRpc('horario');
      if (!p.fecha || `${p.fecha} ${p.hora_inicio}` <= `${hoy} ${hora}` || p.fecha > sumarDias(hoy, 180)) throw errorRpc('fecha');
      if (p.tipo === 'fijo' && !p.dias?.length) throw errorRpc('dias');
      if (p.tipo === 'traslado' ? !(p.origen?.trim() && p.destino?.trim()) : false) throw errorRpc('ruta');
      if (p.tipo !== 'traslado' && (!p.hora_fin || p.hora_fin === p.hora_inicio)) throw errorRpc('horario');
      if ((!p.chicos.length && chicos.length) || p.chicos.some(id => !chicos.some(c => c.id === id))) throw errorRpc('chicos');
      if (p.preferidas.length > 10 || p.preferidas.some(id => !conocidas.some(n => n.id === id))) throw errorRpc('ninera');
      estado.enviosFamilia[p_id] = { huella };
      pedidos.push({ id: p_id, tipo: p.tipo, fecha: p.fecha, dias: p.dias || null, hora_inicio: p.hora_inicio, hora_fin: p.hora_fin || null,
        origen: p.origen || null, destino: p.destino || null, estado: 'recibido' });
      return p_id;
    },
    familia_cancelar_pedido: ({ p_id }) => {
      exigirActiva();
      const i = estado.familia.pedidos.findIndex(x => x.id === p_id);
      if (i < 0) throw errorRpc('no_existe');
      estado.familia.pedidos.splice(i, 1);
      if (estado.enviosFamilia[p_id]) estado.enviosFamilia[p_id].cancelado = true;
      return null;
    },
    // "Mi familia" (20270103_mi_familia.sql). estado.fichaFamilia: { direccion, datos, adultos }.
    familia_ficha: () => estado.familiaActiva ? structuredClone(estado.fichaFamilia) : null,
    familia_guardar_ficha: ({ p_cambios, p_antes }) => {
      exigirActiva();
      const datos = { ...estado.fichaFamilia.datos };
      for (const [k, v] of Object.entries(p_cambios)) {
        const ahora = String(v).trim(), guardado = datos[k] || '';
        if (typeof v !== 'string' || ['direccion', 'chicos'].includes(k) || k.startsWith('c_')) throw errorRpc('invalido');
        if (ahora.length > 1000) throw errorRpc('largo');
        if (guardado !== (p_antes[k] || '') && guardado !== ahora) throw errorRpc('cambio');
        datos[k] = ahora;
      }
      estado.fichaFamilia.datos = datos;
      return structuredClone(datos);
    },
    // Los mensajes (20270101_mensajes_familia.sql). estado.mensajesFamilia: como los devuelve familia_mensajes_leer.
    familia_mensajes_leer: ({ p_desde }) => estado.familiaActiva
      ? structuredClone(estado.mensajesFamilia.filter(m => !p_desde || Date.parse(m.creado_en) > Date.parse(p_desde) - 60000)) : null,
    familia_mensajes_sin_leer: () => estado.familiaActiva ? estado.mensajesFamilia.filter(m => m.de === 'admin' && !m.leido).length : 0,
    familia_mensajes_marcar_leidos: ({ p_hasta }) => {
      estado.mensajesFamilia.forEach(m => { if (m.de === 'admin' && Date.parse(m.creado_en) <= Date.parse(p_hasta)) m.leido = true; });
      return null;
    },
    familia_enviar_mensaje: ({ p_id, p_texto }) => {
      exigirActiva();
      const texto = p_texto.trim(), previo = estado.mensajesFamilia.find(m => m.id === p_id);
      if (!texto) throw errorRpc('mensaje_vacio');
      if (texto.length > 2000) throw errorRpc('mensaje_largo');
      if (previo && previo.texto !== texto) throw errorRpc('id_repetido');
      if (previo) return structuredClone(previo);
      const m = { id: p_id, de: 'familia', mio: true, autor: 'Lucía', texto, creado_en: new Date(Date.parse(ahora) + estado.mensajesFamilia.length * 1000).toISOString(), leido: false };
      estado.mensajesFamilia.push(m);
      return structuredClone(m);
    },
  };
}

module.exports = { rpcFamilia, inicioFamilia, CHICOS, CONOCIDAS };
