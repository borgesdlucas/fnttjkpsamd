# Funil — cópia limpa

Base: **`en-b-3290`** (a variante que está com 100% do tráfego). Gerado em
28/08/2026. É um pacote **neutro**: não vende, não rastreia, não carrega
credencial. Serve como template ou para entregar a terceiro.

## O que foi REMOVIDO

### Arquivos que não entraram

| Arquivo | Por quê |
|---|---|
| `middleware.js` | trava de origem — devolvia **404** sem o header `x-okto-origin`. Se ficasse, nada abriria fora da infra original |
| `js/pixel.js` | pixel do TikTok (TTQ) |
| `js/ss-track.js` | tracking + Supabase de outro projeto |
| `js/stub.js` | monkey-patch de debug que interceptava `fetch`/`XHR` |
| `js/cooud-oneclick.js` | ponte de upsell one-click |
| `ck2.html`, `ck3.html` | páginas de checkout de terceiro salvas em disco |
| `identity-flow-backup.html` | rascunho |
| `*.bak-*` | backups datados |

### Alterado no HTML

- **Links de compra** → `href="#"`, marcados com `data-cta-removido`
  (1 no `index`, 1 no `live`, 2 no `up1`, 2 no `up2`)
- **Scripts de checkout e de widget de upsell** → removidos das tags e das chamadas
- **Container do widget de upsell** no `paid/` → substituído por comentário
- **Credenciais** → viraram placeholders: `__SUPABASE_URL__` e `__SUPABASE_ANON_KEY__`
- **Comentários** que citavam fornecedores → removidos

## O que FICOU (de propósito)

A plumbing de checkout continua no `index.html` e no `live.html`: ela carimba
UTM e o parâmetro de sessão nos links e registra o clique. É genuinamente útil
como template — só trocamos o seletor por domínio de fornecedor pelo gancho
neutro **`a[data-checkout]`**, que os CTAs neutralizados já carregam.

Também ficaram as chamadas a `/api/session` e `/api/event`, que são rotas
relativas — sem backend atrás, elas falham em silêncio (`.catch()` vazio) e não
quebram a página.

## Para reaproveitar

1. Trocar `href="#"` dos elementos com `data-checkout` pelo destino novo
2. Preencher `__SUPABASE_URL__` e `__SUPABASE_ANON_KEY__`, ou remover o bloco
   *Identity Verification Flow* do `index.html` se a feature não for usada
3. Apontar `/api/session` e `/api/event` para um backend, ou remover as chamadas

## Estrutura

```
index.html          landing principal
live.html           variante da landing
up1/ up2/           upsells
thankyou/ paid/     pós-venda
exit/               saída
social-slider.html  componente
css/  js/main.js  images/  fonts/
```

Verificado: nenhuma ocorrência de domínio de checkout, pixel, tag manager,
Supabase ou credencial. Balanço de tags conferido em todas as 8 páginas.
