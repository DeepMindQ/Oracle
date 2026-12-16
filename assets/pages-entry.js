/* Select the same functional workspace on GitHub Pages, with browser-local CRM only. */
(function(){
  const pages=location.origin==="https://deepmindq.github.io" && /^\/Oracle\/(?:index\.html)?$/.test(location.pathname);
  Object.defineProperty(window,"ORACLE_PAGES_LOCAL",{value:pages,writable:false,configurable:false});
})();
