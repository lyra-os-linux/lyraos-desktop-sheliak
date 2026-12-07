# Tarefas

## Fase 1: teclado
- [x] 1.1 Proposta e design
- [x] 1.2 Transições e geometria (`src/snap/layout.ts`) com teste em node
- [x] 1.3 Aplicação nas janelas (`src/snap/snapper.ts`) e componente `snap@lyraos.com.br`
- [x] 1.4 Chaves `snap-left/right/up/down-shortcut` no schema e no inventário
- [x] 1.5 Componente na suíte: `suite.json`, build, spec RPM, testes de payload, README
- [x] 1.6 Teste nativo em GNOME Shell 48 headless com janelas GTK reais
- [x] 1.7 Super+F1 lista os atalhos do Encaixe
- [x] 1.8 lyraos-desktop: habilitar por padrão e liberar Super+setas do Mutter
## Fase 2: arrastar para os cantos
- [x] 2.1 Cantos (`cornerAt`, 32 px das duas bordas; canto encostado em outro monitor não conta) e meias do GNOME (`halfOf`) com teste em node
- [x] 2.2 Arrasto (`src/snap/drag.ts`): prévia do quarto com o estilo `tile-preview` do GNOME, escondendo a prévia de metade do GNOME no canto
- [x] 2.3 Win+setas continuam depois de soltar no canto e depois da metade do GNOME (arrastar até a borda)
- [x] 2.4 Teste nativo: arrasto com ponteiro virtual e grab de movimento do Mutter
- [ ] 2.5 Qualificação na ISO: arrastar pela barra de título real (GTK 4, GTK 3, Firefox, Electron), um e dois monitores
## Fase 3: Snap Layouts (Win+Z)
- [x] 3.1 Layouts e zonas (`src/snap/zones.ts`): metades, 2/3 + 1/3, terços, principal + duas, quartos; bordas arredondadas sem frestas; teste em node
- [x] 3.2 Janela do Win+Z (`src/snap/layoutsPopup.ts`): miniaturas no topo da janela, clique na zona, números (layout e zona) como no Windows 11, Tab/setas, Esc, Win+Z ou clique fora fecham
- [x] 3.3 Metades e quartos do Win+Z contam para as Win+setas; terços guardam o tamanho de antes
- [x] 3.4 Chave `snap-layouts-shortcut` = `['<Super>z']`, traduções pt-BR e es-ES
- [x] 3.5 Teste nativo com teclado e mouse virtuais
- [ ] 3.6 Mostrar os layouts ao parar o mouse sobre o botão maximizar (depende das decorações de cada app; avaliar na ISO)
## Fase 4: Snap Assist
- [x] 4.1 Áreas livres, grade de miniaturas e encaixe da miniatura (`zones.ts`) com teste em node
- [x] 4.2 Assistente (`src/snap/assist.ts`): a área livre com miniaturas vivas das outras janelas (ícone do app se minimizada); clique, Enter ou Tab/setas; Esc ou clique fora param
- [x] 4.3 Dispara depois de Win+←/→ numa janela normal ou maximizada, de soltar num canto ou na borda (metade do GNOME) e do Win+Z; as áreas livres vêm uma por vez
- [x] 4.4 Opção `snap-assist` (padrão ligado) e tradução
- [x] 4.5 Teste nativo com três janelas GTK: clique, Enter, Esc e a opção desligada
