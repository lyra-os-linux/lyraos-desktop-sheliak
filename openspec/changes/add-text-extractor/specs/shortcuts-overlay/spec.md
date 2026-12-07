## ADDED Requirements

### Requirement: Copiar texto da tela
O componente `shortcuts@lyraos.com.br` DEVE registrar o Super+Shift+T. O
atalho DEVE deixar o usuário escolher uma área da tela, ler o texto dela com
o tesseract e copiá-lo para a área de transferência, sem guardar a captura.

#### Scenario: copiar o texto de uma imagem
- **WHEN** o usuário pressiona Super+Shift+T e arrasta sobre um texto na tela
- **THEN** o texto vai para a área de transferência e uma notificação o mostra

#### Scenario: cancelar
- **WHEN** o usuário pressiona Esc durante a seleção
- **THEN** nada é capturado nem copiado

#### Scenario: sem tesseract
- **WHEN** o `tesseract-ocr` não está instalado
- **THEN** o atalho mostra uma notificação de erro e não abre a seleção

### Requirement: Mais atalhos na lista do Super+F1
O Super+F1 DEVE listar também Super+1…9 (apps fixados), numa linha só quando
seguem o padrão, e Super+P (modo de exibição). Os atalhos personalizados que
a imagem Lyra cria DEVEM aparecer em Sistema com nome traduzido enquanto o
usuário mantiver o nome da imagem.

#### Scenario: atalho personalizado da imagem
- **WHEN** o sistema está em pt-BR e o atalho `lyra-task-manager` mantém o nome da imagem
- **THEN** a lista mostra "Abrir o gerenciador de tarefas" em Sistema
