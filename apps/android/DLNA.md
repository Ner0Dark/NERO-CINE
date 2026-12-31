# Transmissão DLNA no Android

O APK de teste para celular usa o botão Transmitir que já existe no player de vídeo. Não é necessário instalar o Nero Cine na TV. Conecte os dois aparelhos à mesma rede Wi-Fi e habilite a reprodução de mídia pela rede na TV.

1. Inicie o vídeo, aguarde a imagem e selecione Transmitir. Escolha a TV pelo nome.
2. A TV recebe a duração, a posição de retomada e as dimensões originais quando disponíveis. O ajuste ao painel fica a cargo da TV. O app não estica nem converte o arquivo para 4K.
3. Use a barra do controle da TV ou os controles de mídia do Android. O menu Transmitir oferece atalhos de 10 e 30 segundos, pausa, volume em TVs compatíveis e próximo episódio quando há uma opção seguinte no catálogo.
4. Para terminar, selecione Encerrar transmissão. Mantenha o Wi-Fi ligado e não force o fechamento do aplicativo durante a sessão.

## Compatibilidade

A transmissão depende do sinal escolhido. O serviço usa o MP4 selecionado, permite leituras parciais e limita o acesso local ao endereço da TV escolhida, em uma rota temporária por sessão. A leitura nativa durante o bloqueio só é usada se uma requisição HTTPS sem credenciais do aplicativo retornar o mesmo trecho MP4, com tamanho e intervalo corretos. Outras fontes podem depender da página em primeiro plano. O app não extrai mídia de iframes. Legendas carregadas separadamente no celular não são incorporadas ao MP4.

A posição de retomada depende do comando Seek da televisão. A seleção de outro episódio depende da página do catálogo ainda aberta. Em alguns aparelhos é preciso desbloquear a tela para essa troca. O Wi-Fi, o Android e a TV podem encerrar a sessão. Em caso de erro, encerre a reprodução antiga na TV antes de tentar novamente.

## Validação manual

- Use um sinal MP4 e confirme a posição inicial, as dimensões e o idioma.
- Faça um salto longo pelo controle da TV e volte. Confira se o contador avança após cada salto.
- Bloqueie o telefone por pelo menos três minutos. Observe o contador da TV e avance para uma parte ainda não carregada.
- Teste pausa, retomada, mudança de episódio e encerramento. Confira que a notificação de mídia e o bloqueio parcial de suspensão desaparecem ao encerrar.
- Nunca inclua chaves de assinatura, endereços temporários de vídeos ou dados pessoais nos arquivos de diagnóstico.
