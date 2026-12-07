# Lista de atalhos

## ADDED Requirements

### Requirement: Super+F1 mostra os atalhos ativos
Quando o usuário pressionar o atalho da chave `shortcuts-overlay-shortcut`
(padrão Super+F1), a extensão `shortcuts@lyraos.com.br` DEVE abrir uma janela
com os atalhos de teclado em vigor, agrupados por categoria. Os valores DEVEM
ser lidos do gsettings no momento em que a janela abre. A janela NÃO DEVE
gravar nenhuma configuração.

#### Scenario: atalho padrão
- **WHEN** o usuário pressiona Super+F1
- **THEN** a janela abre e mostra, por exemplo, "Super + V" para o histórico
  da área de transferência

#### Scenario: atalho alterado pelo usuário
- **WHEN** o usuário mudou "Mostrar a área de trabalho" para Super+Shift+D
  e pressiona Super+F1
- **THEN** a janela mostra "Super + Shift + D", e não "Super + D"

#### Scenario: atalho desativado
- **WHEN** uma ação está sem atalho
- **THEN** ela não aparece na janela

#### Scenario: atalho personalizado
- **WHEN** o usuário criou o atalho "Terminal" com Ctrl+Alt+T em
  Configurações > Teclado
- **THEN** a janela mostra "Terminal — Ctrl + Alt + T" em Personalizados

#### Scenario: busca
- **WHEN** o usuário digita "captura"
- **THEN** a janela mostra só os atalhos de captura de tela

#### Scenario: fechar
- **WHEN** a janela está aberta e o usuário pressiona Esc ou Super+F1
- **THEN** a janela fecha

### Requirement: Super+Home minimiza as outras janelas
Quando o usuário pressionar o atalho da chave `minimize-other-windows-shortcut`
(padrão Super+Home), a extensão DEVE minimizar as janelas da área de trabalho
atual, menos a que tem o foco. No próximo uso, ela DEVE restaurar as janelas
que minimizou e que continuam minimizadas.

#### Scenario: minimizar e restaurar
- **WHEN** há três janelas abertas, uma com foco, e o usuário pressiona Super+Home duas vezes
- **THEN** na primeira as outras duas são minimizadas e na segunda elas voltam, com o foco na mesma janela
