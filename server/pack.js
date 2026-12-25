/** Convierte la hora límite en milisegundos restantes: los relojes de tele y móviles no coinciden. */
export function pack(view) {
  if (!view.timer) return view;
  return { ...view, timer: { total: view.timer.total, left: Math.max(0, view.timer.ends - Date.now()) } };
}
