/* the frame: a centred 3:2 postcard (2:3 on a tall screen), the rail beside it */
window.TPX = {
  upright: () => innerHeight > innerWidth,
  fit({top = 0, bottom = 0, side = 0} = {}) {
    const ar = TPX.upright() ? 2 / 3 : 3 / 2, aw = Math.max(100, innerWidth - 2 * side), ah = Math.max(100, innerHeight - top - bottom);
    let w = aw, h = w / ar; if (h > ah) { h = ah; w = h * ar; }
    w = Math.round(w); h = Math.round(h);
    return {w, h, x: Math.round((innerWidth - w) / 2), y: Math.round((innerHeight - h) / 2)};
  },
  rail(r) {
    const rail = document.querySelector('.xrail');
    if (r.phone) { rail.style.left = 'max(10px,env(safe-area-inset-left))'; rail.style.top = 'max(10px,env(safe-area-inset-top))'; rail.style.bottom = ''; return; }
    if (r.x >= 130) { rail.style.left = Math.max(8, r.x - 124) + 'px'; rail.style.top = r.y + 'px'; rail.style.bottom = ''; }
    else { rail.style.left = '10px'; rail.style.top = ''; rail.style.bottom = 'max(10px,env(safe-area-inset-bottom))'; }
  }
};
{
  const btn = document.querySelector('.xhelp'), panel = document.getElementById('howto');
  const set = on => { panel.classList.toggle('on', on); btn.textContent = on ? '×' : '?'; btn.setAttribute('aria-expanded', on); };
  btn.addEventListener('click', e => { e.stopPropagation(); set(!panel.classList.contains('on')); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  addEventListener('pointerdown', e => { if (!panel.contains(e.target) && e.target !== btn) set(false); });
}
