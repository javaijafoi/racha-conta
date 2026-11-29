# Racha Conta — divisor de contas com QR Pix

App web de um arquivo só, feito para o celular: divide a conta, mostra quem deve a quem e gera o QR Pix de cada pagamento.
No ar em **https://rachaconta.javaijafoi.dev**.

## O que faz
- **Modo rápido**: só o valor, o número de pessoas e a gorjeta, sem nomes, com um QR Pix do valor por pessoa.
- **Três modos no completo**: igual, por item consumido (cada item com quem consumiu) e proporcional (por partes ou percentuais).
- **Gorjeta** de 0%, 5%, 10%, 12%, 15% ou personalizada, aplicada sobre o consumo de cada um, e couvert/taxa dividido igualmente.
- **Quem pagou quanto**: aceita vários pagadores e mostra o saldo de cada pessoa.
- **Quem deve a quem**: junta devedores e credores com poucas transferências.
- **Pix**: gera o QR e o copia e cola (BR Code estático com CRC16) de cada pagamento, com a chave de quem recebe e o valor.
- **Compartilhar**: copia o resumo, envia pelo WhatsApp ou copia um link (o link não leva as chaves Pix).

## Como funciona
100% no navegador, sem servidor e sem cadastro. Valores em centavos inteiros; os centavos que sobram vão para quem tem o maior resto, então a soma sempre fecha. Dados e chaves Pix ficam no `localStorage` do aparelho. O app não processa pagamentos: o pagamento é feito no app do banco.

## Arquivos
- `index.html`: interface (estilo Pico).
- `core.js`: cálculo, acerto de contas e BR Code Pix (sem DOM).
- `qrcode.js`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).
- `test/core.test.js`: testes (`node test/core.test.js`).

## Desenvolvimento
Abra `index.html` direto no navegador. Sem build.
