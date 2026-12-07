# Design

## Componente próprio

Como o Win+V, o atalho fica numa extensão própria para poder ser ligado e
desligado sozinho, sem depender dos perfis de layout. Não precisa de
privilégio especial: só lê gsettings e registra um keybinding.

## Catálogo

`src/shortcuts/catalog.ts` não importa nada do GNOME, para rodar nos testes
em node. Ele define, por categoria, a ação (rótulo traduzível), o schema e a
chave. Na hora de abrir a janela, a extensão lê cada chave; chaves e schemas
ausentes são ignorados, para a janela não quebrar se uma versão do GNOME
remover uma ação. Os atalhos personalizados vêm de
`org.gnome.settings-daemon.plugins.media-keys custom-keybindings`, com o nome
que o usuário deu.

Categorias: Sistema, Janelas, Áreas de trabalho, Lyra, Capturas de tela,
Personalizados.

## Formato

`<Super><Shift>s` vira `Super + Shift + S`; setas viram ←→↑↓, `Page_Up` vira
`Page Up`, `Print` vira `PrtSc`, `Super_L` (tecla de visão geral do Mutter)
vira `Super`. A ordem dos modificadores é fixa (Ctrl, Alt, Shift, Super).

## Win+Home

`src/shortcuts/minimize.ts` minimiza as janelas normais da área de trabalho
ativa, menos a que tem o foco, e guarda quais minimizou. No segundo
Super+Home, restaura as que continuam minimizadas e devolve o foco à janela
original. Uma janela fechada sai da lista (sinal `unmanaged`). Desligar a
extensão esquece a lista sem restaurar nada.

## Janela

`ModalDialog` do Shell, como o Win+V: título, campo de busca com foco,
lista rolável por categoria e botão Fechar (Esc). A busca filtra pela ação e
pelo atalho, sem diferenciar maiúsculas e acentos.
