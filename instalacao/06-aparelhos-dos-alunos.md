# Etapa 6 · Aparelhos dos alunos (Chromebook e Android)

**Tempo estimado:** Chromebook ou tablet de teste: 40 minutos (estimativa, ainda não medida). Depois, cada aparelho: 10 minutos.
**Quem faz:** técnico de TI com acesso de administrador do Google Admin (Chromebook) ou do console Android Enterprise (tablet).
**Ferramentas:** conta de administrador, 1 aparelho de teste da escola (nunca o de um aluno), arquivos de política da pasta `docs/implantacao/aparelho-do-aluno/`.
[FOTO: Chromebook e tablet de teste sobre a mesa, com etiqueta]

O aluno usa o app pelo navegador. Endereço único: `https://app.salalume.com.br`.

## Metas

1. Abrir só o endereço do app, em quiosque, sem outras abas nem barra de endereço.
2. Sem corretor, sugestões e ditado do teclado.
3. Sem salvar senha e sem preencher automaticamente.
4. Sem captura de tela, se a escola quiser.

## Passo a passo

1. Faça tudo primeiro no aparelho de teste.
2. Aplique a política só à unidade organizacional (Chromebook) ou ao perfil (Android) dos alunos.
3. **Chromebook** (`chromebook.md`, valores em `chromebook-politicas.json`): no Google Admin, ajuste:
   - `URLBlocklist` = `["*"]` e `URLAllowlist` = `["https://app.salalume.com.br"]`;
   - `PasswordManagerEnabled`, `AutofillAddressEnabled`, `AutofillCreditCardEnabled` = `false`;
   - `SpellcheckEnabled`, `SpellCheckServiceEnabled`, `PhysicalKeyboardAutocorrect` = `false`;
   - `DisableScreenshots` = `true` (opcional).
4. **Android** (`android.md`, valores em `android-politica.json`): aplique a política do aparelho dedicado: `kioskCustomLauncherEnabled` = `true`, `kioskCustomization.systemNavigation` = `NAVIGATION_DISABLED`, `kioskCustomization.deviceSettings` = `SETTINGS_ACCESS_BLOCKED`, `autofillPolicy` = `AUTOFILL_DISABLED`; e, na configuração gerenciada do `com.android.chrome`, as mesmas chaves de endereço único do Chromebook.
5. Confira que o aparelho recebeu a política: `chrome://policy` no Chromebook; console do MDM no Android.

## Como conferir que deu certo (teste do aluno)

Com o aparelho de teste:
- tentar abrir outro site: bloqueado;
- tentar abrir outra aba: não abre;
- digitar com erro de propósito: sem sublinhado e sem sugestão;
- tentar salvar senha: não oferece;
- tirar captura de tela, se bloqueada: não tira.

Só então estenda aos demais aparelhos. Depois cadastre cada um como mesa (etapa 7).

## Se falhar

| O que aparece | O que fazer |
| --- | --- |
| Política não chega ao aparelho | Confirme a unidade organizacional e sincronize o aparelho; releia `chrome://policy`. |
| Corretor ainda aparece no teclado | Pergunta em aberto, ver `LACUNAS.md` L-03. Registre o aparelho e o teclado. |
| Barra de endereço ou abas aparecem | Ver `LACUNAS.md` L-04. Não estenda aos demais aparelhos. |
| Site fora do app abre | A lista `URLAllowlist` está errada ou não foi aplicada. Releia o passo 3. |

## Em implantação

O guia oficial ainda traz perguntas sem resposta (cadastro de quiosque, teclado virtual, Chrome gerenciado no Android). Nada foi inventado aqui: estão em `LACUNAS.md`.
