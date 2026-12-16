/* GitHub Pages entry only. Do not change the production sign-in or vault. */
(function(){
  if(location.origin!=="https://deepmindq.github.io" || !/^\/Oracle\/(?:index\.html)?$/.test(location.pathname))return;
  // Prevent subsequent production scripts or API requests from running on this redirect document.
  const policy=document.createElement("meta");
  policy.httpEquiv="Content-Security-Policy";
  policy.content="script-src 'none'; connect-src 'none'; object-src 'none'";
  document.head.append(policy);
  location.replace(new URL("demo.html",location.href).href);
})();
