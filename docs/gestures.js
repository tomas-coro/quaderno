'use strict';
(() => {
  function install({view,rail,sheet,adjacent,navigate,preview,canNavigate,mobile,reduced}) {
    let drag=null;
    let suppressClickUntil=0;
    const shade=(element,name,value)=>element.style.setProperty(name,`${value}px`);
    function tabAt(e) {
      const button=document.elementFromPoint(e.clientX,e.clientY)?.closest('.nav-button[data-action=navigate]');
      return button&&rail.contains(button)?button.dataset.value:null;
    }
    function reset() {
      if (!drag) return;
      if (drag.kind==='view') view.style.removeProperty('--gesture-x');
      if (drag.kind==='sheet') sheet.style.removeProperty('--sheet-drag');
      if (drag.kind==='rail'&&drag.axis==='x') preview(null);
      drag=null;
    }
    document.addEventListener('pointerdown',e=>{
      suppressClickUntil=0;
      if (!e.isPrimary || e.button!==0 || !mobile.matches || drag || !(e.target instanceof Element)) return;
      const target=e.target;
      let kind;
      if (sheet.open) {
        if (e.pointerType==='mouse'||!target.closest('.sheet-handle')) return;
        kind='sheet';
      } else if (rail.contains(target)) {
        if (!canNavigate() || !target.closest('.nav-button[data-action=navigate]')) return;
        kind='rail';
      } else {
        if (!canNavigate() || e.pointerType==='mouse' || !view.contains(target) || target.closest('input, textarea, select, [contenteditable], [data-no-swipe], a')) return;
        if (e.clientX<22 || e.clientX>window.innerWidth-22) return;
        kind='view';
      }
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,kind,axis:null};
    },{passive:true});
    document.addEventListener('pointermove',e=>{
      if (!drag||e.pointerId!==drag.id) return;
      const x=e.clientX-drag.x, y=e.clientY-drag.y;
      if (!drag.axis && Math.hypot(x,y)>=10) {
        if (Math.abs(x)>Math.abs(y)*1.3) drag.axis='x';
        else if (Math.abs(y)>Math.abs(x)*1.15) drag.axis='y';
      }
      if (drag.kind==='rail'&&drag.axis==='x') preview(tabAt(e));
      if (reduced.matches) return;
      if (drag.kind==='view'&&drag.axis==='x') {
        const strength=adjacent(x<0?1:-1)?0.27:0.11;
        shade(view,'--gesture-x',Math.min(56,Math.max(-56,x*strength)));
      }
      if (drag.kind==='sheet'&&drag.axis==='y') shade(sheet,'--sheet-drag',Math.max(0,y));
    },{passive:true});
    document.addEventListener('pointerup',e=>{
      if (!drag||e.pointerId!==drag.id) return;
      const {x,y,time,kind,axis}=drag;
      const dx=e.clientX-x, dy=e.clientY-y;
      const railTarget=kind==='rail'&&axis==='x'?tabAt(e):null;
      reset();
      if (kind==='rail'&&axis==='x') {
        suppressClickUntil=performance.now()+360;
        if (railTarget) navigate(railTarget);
      }
      if (kind==='view'&&axis==='x'&&Math.abs(dx)>=16) {
        suppressClickUntil=performance.now()+360;
        const enough=Math.abs(dx)>=66 || (Math.abs(dx)>=42 && e.timeStamp-time<260);
        if (!enough || Math.abs(dx)<Math.abs(dy)*1.25) return;
        const next=adjacent(dx<0?1:-1);
        if (next) navigate(next);
      }
      if (kind==='sheet'&&axis==='y'&&dy>78&&Math.abs(dx)<dy*0.55) sheet.close();
    },{passive:true});
    document.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)reset();},{passive:true});
    document.addEventListener('click',e=>{
      if (e.detail===0 || performance.now()>=suppressClickUntil) return;
      suppressClickUntil=0;
      e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    window.addEventListener('blur',reset);
    mobile.addEventListener?.('change',reset);
  }
  window.quadernoGestures={install};
})();
