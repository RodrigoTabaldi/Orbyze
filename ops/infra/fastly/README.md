# Fastly CDN — Orbyze

Este diretório contém a configuração VCL ([orbyze.vcl](orbyze.vcl)) para uso com **Fastly CDN** na frente do Nginx/aplicação:

- **Rotas públicas** (`/`, `/radar`, `/atlas`, `/academy`, `/labs`, `/tools`, `/hub`, `/insights`, `/buscar`, `/_next/static/*`, `/brand/*`, `/api/v1/articles`, `/api/v1/concepts`, `/api/v1/guides`, `/api/v1/tools`, `/api/v1/search`, `/api/v1/insights`): cacheadas na borda usando `Surrogate-Control`, `Surrogate-Key` e `stale-while-revalidate` / `stale-if-error`.
- **Rotas privadas e autenticação** (`/meu-espaco`, `/conta`, `/admin`, `/entrar`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha`, `/api/v1/me`, `/api/v1/admin`, `/api/v1/tutor`, `/api/auth`, `/api/internal`) ou requisições com cookie `better-auth.session_token` / header `Authorization`: passam direto (`pass`) sem cache na CDN.
- **Origin Shield / Micro-cache no Nginx:** tanto `ops/infra/nginx/orbyze.conf` (produção) quanto `ops/infra/nginx/orbyze-scale.conf` (simulação local) implementam `proxy_cache` com `proxy_cache_lock`, `proxy_cache_background_update` e headers `Surrogate-Control` / `Cache-Control` consistentes com a VCL.
- **Invalidação:** utilize `Surrogate-Key` (`orbyze-public`, `orbyze-assets`, `orbyze-home`, `orbyze-radar`, `orbyze-atlas`, `orbyze-academy`, `orbyze-labs`, `orbyze-tools`, `orbyze-hub`, `orbyze-search`, `orbyze-insights`) para purge seletivo via API do Fastly.
