# Nero Cine para dispositivos • 0.2.0

Estes clientes de teste abrem a versão HTTPS publicada no Render. Precisam de internet. As atualizações do catálogo e da interface chegam pelo site. Nenhum pacote contém credenciais de usuário ou chaves de servidor.

## Abertura

O Android permite iniciar mídia no WebView sem toque. No Windows, o aplicativo configura o próprio WebView2 para reprodução automática, sem alterar o navegador do sistema. A versão para TV usa um vídeo H.264 de 1280 × 720 a 30 fps com áudio AAC em public/nero-opening-v2.mp4. A abertura respeita a preferência de movimento reduzido e o volume do aparelho.

## Entrar na televisão

1. Abra o aplicativo ou acesse https://nero-cine.onrender.com/?device=tv no navegador da TV.
2. Leia o QR com o celular. Abra o endereço do Nero Cine e entre na sua conta, se necessário.
3. Digite os seis números exibidos na televisão e toque em **Autorizar esta TV**. Confirme apenas uma tela que estiver à sua frente.
4. O código expira em três minutos. Se necessário, use **Novo código** ou **Usar senha**.
5. Em um aparelho compartilhado, ao terminar, abra **Meu perfil** e escolha **Sair da conta**. A sessão do telefone continua ativa.

No Windows, abra **Entrar** e **Entrar com QR Code**. O link alternativo também funciona no navegador do próprio computador.

## Android e Android TV

Os dois APKs têm identificadores diferentes. Use o APK Android para celular e o AndroidTV para a TV. O aplicativo usa o WebView do sistema e precisa de Android 7 ou posterior com WebView atualizado. A variante Android detecta TVs automaticamente. Essas versões usam certificado de teste e não se destinam à Play Store. Para recompilar no PowerShell, execute android/build.ps1 com os parâmetros -Sdk (SDK com plataforma 35 e Build Tools 35), -Java (JDK 17) e -Destination (pasta de trabalho externa ao repositório). Mantenha o arquivo de assinatura privado.

## Windows x64

Extraia a pasta inteira e abra NeroCine.exe. Mantenha as DLLs juntas. Requer .NET Framework 4.6.2 ou posterior e Microsoft Edge WebView2 Runtime. F11 alterna tela cheia. O executável de teste não é assinado comercialmente. Para compilar, passe -Sdk com a pasta extraída do pacote NuGet Microsoft.Web.WebView2 1.0.4402.50 e -Destination para windows/build.ps1.

## LG webOS

O pacote IPK é para teste no modo de desenvolvedor. Compile a pasta lg com ares-package da CLI webOS. Esta versão não chama as APIs Luna. Valide em uma TV física antes de distribuir.

## Samsung Tizen

O WGT é um pacote de desenvolvimento sem assinatura. Importe a pasta samsung no Tizen Studio, configure os certificados Samsung do autor e do distribuidor para o aparelho de teste e gere o pacote assinado. Não está pronto para instalar na TV ou publicar na loja.

## iPhone e iPad

O projeto usa SwiftUI e WKWebView. Em macOS com Xcode e XcodeGen, abra a pasta ios, execute xcodegen generate, abra NeroCine.xcodeproj e configure a equipe e a assinatura. Ainda não há um IPA compilado. Até lá o site pode ser adicionado à tela inicial pelo Safari.

## Fontes

A busca aceita nomes, endereços de título do IMDb ou TMDB e códigos como tt0133093, tmdb:movie:603 e tmdb:tv:1399. Selecione a fonte e, para séries, a temporada e o episódio. Os players externos definem áudio, legendas, disponibilidade regional e restrições de incorporação. Use apenas conteúdo autorizado.

A grade agrega a TV Câmara, a RedeFlixAPI e a lista brasileira do IPTV-org (https://github.com/iptv-org/iptv). É possível complementar a grade com M3U e XMLTV no aparelho. Uma emissora pode ter mais de uma transmissão. A lista não certifica a disponibilidade de um canal. A reprodução integrada exige HTTPS, um formato compatível e permissão da fonte.

## Publicação de pacotes

A página /downloads usa public/pacotes/versoes.json. Para uma nova versão, atualize a versão do cliente e compile o pacote. No Android, mantenha a chave de assinatura e aumente o versionCode. Coloque somente os pacotes de distribuição em public/pacotes, substitua as entradas em apps/releases.mjs e execute node apps/releases.mjs. Remova da pasta os pacotes substituídos antes de rodar npm test e npm run build. Nunca publique chaves de assinatura. A página consulta as versões publicadas, sem acesso à versão nativa instalada. A instalação de novos pacotes é manual.
