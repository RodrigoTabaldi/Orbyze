# Fastly VCL — Orbyze Edge CDN
sub vcl_recv {
  #FASTLY recv

  # Nunca cachear mutações
  if (req.request != "GET" && req.request != "HEAD") {
    return(pass);
  }

  # Healthchecks não devem ser cacheados na borda
  if (req.url.path ~ "^/health") {
    return(pass);
  }

  # Rotas privadas e de autenticação sempre vão direto para a origem
  if (
    req.url.path ~ "^/api/auth" ||
    req.url.path ~ "^/api/v1/me" ||
    req.url.path ~ "^/api/v1/admin" ||
    req.url.path ~ "^/api/v1/tutor" ||
    req.url.path ~ "^/api/internal" ||
    req.url.path ~ "^/meu-espaco" ||
    req.url.path ~ "^/conta" ||
    req.url.path ~ "^/admin" ||
    req.url.path ~ "^/entrar" ||
    req.url.path ~ "^/cadastro" ||
    req.url.path ~ "^/recuperar-senha" ||
    req.url.path ~ "^/redefinir-senha"
  ) {
    return(pass);
  }

  # Requisições autenticadas (Authorization ou cookie de sessão) ignoram cache de borda
  if (req.http.Authorization || req.http.Cookie ~ "session_token") {
    return(pass);
  }

  # Remove cookies irrelevantes em rotas públicas para maximizar hit ratio no Fastly
  unset req.http.Cookie;
  return(lookup);
}

sub vcl_fetch {
  #FASTLY fetch

  if (beresp.status >= 500 && beresp.status < 600) {
    set beresp.ttl = 0s;
    set beresp.cacheable = false;
    return(deliver);
  }

  # Respeita explicitamente respostas privadas ou no-store da origem
  if (beresp.http.Surrogate-Control ~ "no-store" || beresp.http.Cache-Control ~ "(private|no-store)") {
    return(pass);
  }

  # Honra Surrogate-Control vindo da origem e evita vazar Set-Cookie em cache público
  if (beresp.http.Surrogate-Control) {
    unset beresp.http.Set-Cookie;
  }

  return(deliver);
}

sub vcl_deliver {
  #FASTLY deliver
  set resp.http.X-CDN = "fastly";
  if (obj.hits > 0) {
    set resp.http.X-CDN-Cache = "HIT";
  } else {
    set resp.http.X-CDN-Cache = "MISS";
  }
  unset resp.http.X-Powered-By;
  return(deliver);
}
