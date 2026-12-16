/* GitHub Pages entry only. Do not change the production sign-in or vault. */
(function(){
  const pages=location.origin==="https://deepmindq.github.io";
  const work=/\/workspace\.html$/.test(location.pathname);
  if(work&&pages&&location.pathname==="/Oracle/workspace.html")return;
  if(!work&&(!pages||!/^\/Oracle\/(?:index\.html)?$/.test(location.pathname)))return;
  // Prevent subsequent production scripts or API requests from running on this redirect document.
  const policy=document.createElement("meta");
  policy.httpEquiv="Content-Security-Policy";
  policy.content="script-src 'none'; connect-src 'none'; object-src 'none'";
  document.head.append(policy);
  location.replace(new URL(work?"index.html":"workspace.html",location.href).href);
})();
