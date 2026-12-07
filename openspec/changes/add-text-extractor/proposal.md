# add-text-extractor

## Por quê

Quem vem do Windows usa o Extrator de Texto do PowerToys para copiar o texto
de uma imagem, de um vídeo ou de uma janela que não deixa selecionar. O Lyra
não tinha nada parecido. A lista do Super+F1 também deixava de fora atalhos
do GNOME úteis para quem vem do Windows (Super+1…9 e Super+P), e mostrava os
atalhos personalizados da imagem com o nome em inglês.

## O que muda

- Super+Shift+T (chave `text-extractor-shortcut`) escurece a tela; o usuário
  arrasta um retângulo, e o texto dentro dele é lido com o tesseract e vai
  para a área de transferência. Uma notificação mostra o começo do texto.
  Esc, o botão direito ou um clique sem arrastar cancelam.
- O tesseract lê no idioma do sistema e em inglês, entre os instalados. A
  captura vai para um arquivo temporário apagado logo depois da leitura.
- Sem o `tesseract-ocr`, o atalho só avisa que falta o reconhecimento de
  texto. O spec RPM passa a recomendar o pacote.
- O catálogo do Super+F1 ganha "Abrir o app fixado pela posição"
  (`switch-to-application-1…9`, mostrado numa linha só como `Super + 1…9`)
  e "Alternar o modo de exibição" (`switch-monitor`).
- Os atalhos personalizados que a imagem cria (`lyra-task-manager`,
  `lyra-terminal`, `lyra-emoji`, `lyra-about`, `lyra-accessibility`) aparecem
  em Sistema com o nome traduzido enquanto o usuário não os renomear.
- Sheliak passa a 2.0.9.

## O que fica de fora

- Escolher o idioma da leitura ou ler tabelas e layouts complexos.
- Win+., Win+Pause e Win+U: são atalhos personalizados da imagem
  (lyraos-desktop), sem código na Sheliak.

## Impacto

- Super+Shift+T não tem uso no GNOME 48 nem nas extensões Sheliak.
- A leitura roda fora do gnome-shell (subprocesso `tesseract`); o Shell só
  captura a área e copia o texto.
