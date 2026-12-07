# add-snap-layouts

## Por quê

O GNOME 48 só encaixa janelas em metades (Super+←/→ ou arrastando até a
borda). Quem vem do Windows 11 usa quartos de tela, Win+setas em sequência
e os Snap Layouts para organizar duas a quatro janelas. Sem isso, o usuário
redimensiona cada janela à mão ou instala uma extensão de tiling automático,
que muda o comportamento de todas as janelas e confunde esse público.

## O que muda

Novo componente `snap@lyraos.com.br` (Lyra Encaixe), independente dos perfis
de layout, como a Área de Transferência e os Atalhos. Entra em fases:

1. **Teclado (esta etapa).** Win+setas como no Windows 11:
   - janela normal: Win+← / Win+→ encaixa na metade; Win+↑ maximiza;
     Win+↓ minimiza;
   - metade esquerda: Win+↑ vai para o quarto de cima, Win+↓ para o de
     baixo; Win+→ devolve a janela ao tamanho e lugar de antes;
   - quarto: Win+↑/↓ alterna entre o quarto e a metade; Win+←/→ passa ao
     quarto do outro lado;
   - maximizada: Win+↓ restaura; Win+←/→ encaixa na metade;
   - na metade da borda do monitor, Win+← / Win+→ passa à metade oposta do
     monitor vizinho.
2. **Arrastar para os cantos.** Arrastar a janela até um canto mostra a
   prévia do quarto; as bordas continuam com as metades do GNOME.
3. **Snap Layouts.** Win+Z mostra os layouts (metades, terços, quartos,
   principal + duas) para a janela em foco.
4. **Snap Assist.** Depois de encaixar, as outras janelas aparecem em
   miniatura no espaço livre para completar o layout.

## O que fica de fora

- Tiling automático (cada janela nova ocupa um bloco): não é o que o
  público do Windows espera.
- Grupos de encaixe na barra de tarefas (Snap Groups) e lembrar o layout
  ao religar o monitor: avaliar depois da fase 4.

## Impacto

- Super+←/→ são do Mutter (`toggle-tiled-left/right`) e Super+↑/↓ do
  `maximize`/`unmaximize`. A imagem (lyraos-desktop) libera essas
  combinações para o componente, como fez com o Super+Home; o Alt+F5 e o
  Alt+F10 do GNOME continuam. Fora da imagem Lyra, o Mutter mantém os
  atalhos e o componente só registra os seus se estiverem livres.
- O Super+F1 passa a listar os atalhos do Encaixe.
- Sheliak 2.1.0: componente novo, nove extensões na suíte.
