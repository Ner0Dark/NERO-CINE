# NERO CINE — Reformulação 2.1

## Mudanças desta versão

### Interface
- Removida a identificação visual `NERO CINE / DESKTOP`.
- Substituído o título genérico do topo por `Encontre sua próxima história`.
- Refinados o destaque principal, cartões do catálogo, efeitos de hover e hierarquia visual no desktop.
- Ajustada a composição da página de detalhes para desktop e celular.

### Página cinematográfica
- O detalhe do título agora usa pôster em destaque sobre a imagem de fundo.
- Mostra sinopse, gêneros, duração ou quantidade de temporadas, nota, ano e status.
- Exibe direção quando a TMDB retorna o crédito de diretor; para séries, mostra criadores quando disponíveis.
- Mantém elenco/equipe, trailer, botão de reprodução, lista, coleções e seletor de temporadas/episódios.

### Continuar assistindo
- Cartões com imagem do episódio quando disponível, identificação de temporada/episódio, porcentagem e tempo restante.
- Barra de progresso acessível e ação individual para remover o título do histórico.
- O histórico continua sincronizado com o armazenamento local e, quando configurado, com a biblioteca Supabase.

## Limites importantes
- O progresso em tempo real depende de o player expor duração e posição do vídeo. O player HTML5 interno faz isso.
- Players externos incorporados em iframe de outro domínio não permitem que o NERO CINE leia com segurança o tempo assistido, devido à política de mesma origem. Nesses casos, a plataforma registra o título/episódio aberto, mas não inventa porcentagem nem tempo restante.
- Diretor, elenco, trailer, sinopse e metadados dependem dos dados disponibilizados pela TMDB e da chave configurada.

## Como executar
1. Extraia o ZIP.
2. Abra a pasta `nero-cine` no VS Code.
3. Execute `npm ci`.
4. Configure `VITE_TMDB_API_KEY` no `.env` local, se ainda não estiver configurada.
5. Execute `npm run dev`.

Não inclua `node_modules` no ZIP; as dependências devem ser instaladas na máquina de destino.
