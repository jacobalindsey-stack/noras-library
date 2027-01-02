// Space Race: two thumbs on the glass are for steering and firing, never for
// zooming the page. Safari on an iPad ignores a page that asks not to be
// zoomed, so the pinch and the double tap are stopped here, and if the picture
// ever does end up zoomed in, it's put back.
const stop = e => { if (e.cancelable) e.preventDefault(); }, hard = { passive: false, capture: true };
const text = e => e.target && e.target.closest && e.target.closest('input,textarea'), press = e => e.target && e.target.closest && e.target.closest('button,a,input,textarea,.scroll,.card');
for (const k of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(k, stop, hard); // the pinch, in Safari
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) stop(e); }, hard);
document.addEventListener('touchstart', e => { if (!press(e)) stop(e); }, hard); // the road and the sky: nothing there is for the browser
let at = 0; document.addEventListener('touchend', e => { const n = Date.now(), quick = n - at < 350; at = n; if (quick && !text(e)) { const b = e.target.closest && e.target.closest('button,a'); if (!b) stop(e); } }, hard);
document.addEventListener('dblclick', stop, hard); document.addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, hard);
const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]');
if (vv && meta) {
  const want = meta.content; let t = 0;
  const back = () => { clearTimeout(t); t = setTimeout(() => { if (vv.scale < 1.02) return; meta.content = want.replace('initial-scale=1', 'initial-scale=1.0001').replace('maximum-scale=1', 'maximum-scale=1.0001'); requestAnimationFrame(() => requestAnimationFrame(() => { meta.content = want; window.scrollTo(0, 0); })); }, 120); };
  vv.addEventListener('resize', back); vv.addEventListener('scroll', back); document.addEventListener('visibilitychange', back);
}
