# Design

## Estados e transições

Cada janela está em um encaixe: `normal`, `maximized`, `left`, `right`,
`top-left`, `top-right`, `bottom-left` ou `bottom-right`. A transição por
seta é uma função pura (`src/snap/layout.ts`), testada em node, que devolve
o próximo encaixe, `minimize`, `restore` ou a troca de monitor.

O encaixe atual vem do Mutter (maximizada) ou do registro do componente:
a janela que o componente encaixou guarda o encaixe e o retângulo. Se o
retângulo mudou (o usuário arrastou ou redimensionou), a janela volta a
contar como `normal`.

## Geometria

O retângulo de cada encaixe vem da área de trabalho do monitor
(`Main.layoutManager.getWorkAreaForMonitor`), sem espaçamento, como no
Windows 11. Larguras e alturas ímpares ficam com o pixel a mais no lado
direito e no de baixo, para que dois encaixes vizinhos cubram a área toda.

## Restaurar

Antes do primeiro encaixe, o componente guarda o retângulo da janela
normal. "Restaurar" volta a ele, limitado à área de trabalho atual.

## Aplicação

`unmaximize(BOTH)` quando preciso e `move_resize_frame(true, …)`. As
janelas que não podem ser redimensionadas (`allows_resize()` falso) só
maximizam e minimizam, como no Windows.
