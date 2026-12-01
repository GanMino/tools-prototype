// Modular tool pack registry for Sakuga Toolbox
(() => {
'use strict';

window._EXTRA_VIEWS = window._EXTRA_VIEWS || {};
window._EXTRA_MOUNTED = window._EXTRA_MOUNTED || {};
window._ACTIVE_EXTRA_ID = null;

window.registerToolPack = function(defs) {
  if (!Array.isArray(defs)) return;
  defs.forEach(function(def) {
    if (!def || !def.id) return;
    if (typeof TOOLS !== 'undefined' && Array.isArray(TOOLS)) {
      TOOLS.push({
        cat: def.cat,
        id: def.id,
        name: def.name,
        icon: def.icon,
        desc: def.desc
      });
    }
    if (def.libs && def.libs.length && typeof TOOL_LIBS !== 'undefined') {
      TOOL_LIBS[def.id] = def.libs;
    }
    window._EXTRA_VIEWS[def.id] = def;
  });
};

window.mountExtraView = function(id) {
  if (!id) return null;
  var existing = document.getElementById('view-' + id);
  if (existing) return existing;
  var def = window._EXTRA_VIEWS[id];
  if (!def) return null;
  var main = document.querySelector('main.main');
  if (!main) return null;
  main.insertAdjacentHTML('beforeend', '<section class="view view--tool" id="view-' + id + '">' + def.html + '</section>');
  window._EXTRA_MOUNTED[id] = true;
  if (typeof def.onMount === 'function') {
    def.onMount();
  }
  return document.getElementById('view-' + id);
};

window.notifyViewSwitch = function(nextId) {
  var prevId = window._ACTIVE_EXTRA_ID;
  if (prevId && prevId !== nextId) {
    var prevDef = window._EXTRA_VIEWS[prevId];
    if (prevDef && typeof prevDef.onLeave === 'function') {
      try { prevDef.onLeave(); } catch (e) {}
    }
  }
  if (nextId && window._EXTRA_VIEWS[nextId]) {
    window._ACTIVE_EXTRA_ID = nextId;
    var curDef = window._EXTRA_VIEWS[nextId];
    if (curDef && typeof curDef.onEnter === 'function') {
      try { curDef.onEnter(); } catch (e) {}
    }
  } else {
    window._ACTIVE_EXTRA_ID = null;
  }
};
})();
