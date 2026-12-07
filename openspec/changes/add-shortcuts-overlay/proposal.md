# add-shortcuts-overlay

## Por quê

O Lyra adicionou atalhos no estilo do Windows (Win+E, Win+I, Win+D, Win+R,
Win+V e outros), mas não há onde vê-los. A lista do GNOME fica escondida em
Configurações > Teclado, e quem vem do Windows não sabe que ela existe. Um
atalho que mostra os atalhos ativos ajuda o usuário a descobrir o resto.

## O que muda

- Novo componente `shortcuts@lyraos.com.br` (Lyra Atalhos), independente dos
  perfis de layout, como a Área de Transferência.
- Super+F1 (chave `shortcuts-overlay-shortcut`) abre uma janela com os
  atalhos que valem agora, agrupados por categoria, com busca. Super+F1 de
  novo ou Esc fecha.
- Os valores são lidos do gsettings ao abrir a janela. Um atalho que o
  usuário mudou aparece com o valor novo, e um atalho vazio não aparece.
  Os atalhos personalizados de Configurações > Teclado também entram.
- Super+Home (chave `minimize-other-windows-shortcut`) minimiza as outras
  janelas da área de trabalho atual, como no Windows; um novo Super+Home
  restaura as que ainda estiverem minimizadas. Fica no mesmo componente,
  que reúne os atalhos que precisam de código.
- O catálogo inclui os atalhos novos da imagem: navegador, calculadora,
  microfone, leitor de tela e lupa.
- Sheliak passa a 2.0.8. A imagem (lyraos-desktop) habilita o componente
  por padrão e exige `sheliak >= 2.0.8`.

## O que fica de fora

- Editar atalhos pela janela: a edição continua em Configurações > Teclado.
- Atalhos internos de cada aplicativo (a janela "Atalhos" do GTK continua
  no Ctrl+? de cada app).
- Ações do GNOME que o catálogo não lista. O catálogo cobre as ações do dia
  a dia; as demais continuam visíveis em Configurações > Teclado.

## Impacto

- Super+F1 não tem uso no GNOME 48 nem nas extensões Sheliak.
- Super+Home é o padrão do GNOME para ir à área de trabalho 1. A imagem
  (lyraos-desktop) libera essa combinação; fora da imagem Lyra, o GNOME
  continua com ela e o Mutter recusa o atalho da extensão.
- Só leitura de gsettings; nada é gravado.
