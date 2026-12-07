## ADDED Requirements

### Requirement: Win+setas como no Windows 11
O componente `snap@lyraos.com.br` DEVE encaixar a janela em foco em metades
e quartos da área de trabalho com Win+setas, na sequência do Windows 11.

#### Scenario: metade e quarto
- **WHEN** o usuário pressiona Win+← e depois Win+↑ numa janela normal
- **THEN** a janela ocupa o quarto de cima à esquerda da área de trabalho

#### Scenario: voltar ao tamanho de antes
- **WHEN** a janela está na metade esquerda e o usuário pressiona Win+→
- **THEN** a janela volta ao tamanho e ao lugar de antes do encaixe

#### Scenario: o usuário moveu a janela
- **WHEN** a janela encaixada foi arrastada pelo usuário
- **THEN** o próximo Win+seta a trata como janela normal

#### Scenario: janela de tamanho fixo
- **WHEN** a janela não pode ser redimensionada
- **THEN** Win+←/→ não a altera, e Win+↑/↓ maximiza e minimiza
