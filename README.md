# CartoLab — SIG e Cartografia

Sistema de informação geográfica no navegador, do dado ao mapa final. Feito para o ensino, a pesquisa e a extensão em Sensoriamento Remoto, Geoprocessamento e Cartografia: abre vetores e imagens de satélite, faz análises espaciais, de terreno e de imagem, trata dados do Cadastro Ambiental Rural e produz mapas tecnicamente corretos, prontos para impressão.

Roda no navegador, inclusive em computadores antigos e no celular, e funciona sem internet depois do primeiro acesso. Os dados são processados só no aparelho do usuário: nenhum arquivo é enviado a servidor algum. Duas bibliotecas opcionais (o decodificador JPEG 2000 e o executor de modelos ONNX) são baixadas do jsDelivr na primeira vez em que são usadas; os dados continuam no aparelho.

**Acesse:** <https://santosjp10.github.io/cartolab/>

Versão atual: **4.4.1**

## Funcionalidades

**Dados**
- Abre Shapefile (arquivos soltos, pasta inteira ou .zip), GeoPackage, GeoJSON, KML/KMZ, GPX, CSV com coordenadas (inclusive em graus, minutos e segundos), DXF, GeoTIFF (inclusive comprimido em LZW, Deflate, ZSTD, JPEG e WebP) e JPEG 2000 (bandas do Sentinel-2 em pacote SAFE)
- Download de dados vetoriais do OpenStreetMap (estradas, hidrografia, edificações, uso do solo, pontos de interesse ou qualquer etiqueta `chave=valor`) pela API Overpass, como o OSM Downloader do QGIS
- Serviços web WMS, WMTS, WFS e OGC API; busca de imagens de satélite em catálogos STAC (Sentinel-2, Landsat e outros), com mosaico
- Exporta Shapefile, GeoPackage, GeoJSON, KML/KMZ, GPX, CSV, DXF e GeoTIFF; projeto e estilos para o QGIS (.qgz, QML, SLD)
- Trabalha em SIRGAS 2000 (UTM, Albers e Policônica); converte SAD69 e Córrego Alegre com os parâmetros do IBGE

**Análise**
- Geoprocessamento vetorial: buffer, recorte, diferença, interseção, dissolver, união, seleção por atributos e por localização, estatística espacial, Voronoi, Kernel
- Raster: índices espectrais (NDVI, NDWI, SAVI, EVI…), componentes principais, Tasseled Cap, mistura espectral linear, calculadora raster, reclassificação, estatística zonal
- Classificação de imagens: não supervisionada (K-médias, ISODATA, Isoseg) e supervisionada (MaxVer, Random Forest, SVM, gradient boosting, rede neural MLP, k-NN, SAM e outros), por pixel ou por objeto (segmentação por crescimento de regiões, SLIC ou multirresolução), modelos ONNX treinados fora, cena inteira em resolução total e avaliação de exatidão ponderada por área
- Terreno e hidrologia: declividade, relevo sombreado, curvas de nível, perfil, bacias hidrográficas e morfometria, visualização 3D
- Interpolação (IDW, krigagem, TIN), análise multicritério (AHP), georreferenciamento de mapas escaneados
- Cadastro rural: memorial descritivo no padrão do INCRA (SIGEF) e Código Florestal (APP, Reserva Legal, topo de morro, bordas de chapada, módulos fiscais)

**Mapa e layout**
- Simbologia por símbolo único, categorias, valores graduados e símbolos proporcionais, com hachuras e rótulos
- Layout de A4 a A0 com moldura nas margens da ABNT, legenda, escala, seta norte com convergência meridiana, grade de coordenadas e quadros de localização
- Verificador cartográfico; exporta PDF vetorial, PNG, SVG, atlas (uma página por feição) e mapa web interativo em HTML

**Ensino e campo**
- Modo atividade: o professor cria a atividade, o aluno entrega e o professor corrige com planilha de notas
- Coleta de campo no celular: GPS, formulário por camada, fotos, trilha, mapa de fundo offline e envio para o computador
- Histórico de processamento exportável como script em Python ou R
- Interface em português, com tradução parcial para espanhol e inglês (Ajuda › Idioma)

## Novidades da versão 4.4: legenda e consulta dos serviços web

- **Legenda do servidor no layout.** A legenda das camadas WMS e WMTS ao vivo entra na legenda do layout, na ordem do painel, e sai no PDF, no PNG e no SVG. Em servidores GeoServer, são pedidas só as classes presentes na área do mapa, em 180 dpi; se o servidor não aceitar, vem a legenda completa. Em Estilo da camada é possível ocultá-la ou mudar o tamanho. O verificador avisa quando o servidor não fornece a legenda ou quando o texto fica menor que 5 pt.
- **Consulta com um clique.** A ferramenta Identificar mostra os atributos do ponto nas camadas WMS ao vivo visíveis, quando o servidor permite. Camadas só na tela (IBGE) e WMTS não oferecem essa consulta.
- **WMTS.** Camadas com data ou outra dimensão (como as da NASA) passam a abrir na data padrão do servidor, que aparece no nome da camada. Também foram tratados os níveis mínimos e a legenda.
- **Emendas.** As linhas claras entre os quadros das camadas ao vivo foram eliminadas nas escalas de trabalho.
- **Correção 4.4.1.** Em mapa muito mais aproximado do que o nível máximo da camada (comum nos dados da NASA), aparecia uma linha de cor trocada na emenda entre quadros. Nessa situação, a imagem agora também mostra os seus pixels, sem suavização.

## Novidades da versão 4.3: camadas de serviço web ao vivo

- **WMS e WMTS no painel de camadas.** Em Arquivo › Adicionar serviço web, *Adicionar ao mapa (ao vivo)* coloca a camada no painel, com ordem, visibilidade e opacidade próprias. É possível sobrepor várias, entre os vetores e as imagens do projeto. A legenda do servidor aparece em Estilo da camada.
- **Layout e exportação.** A camada entra no layout, no PDF, no PNG e no SVG, na posição em que está no painel e com o crédito da fonte. Se o servidor não autorizar a cópia da imagem, a camada fica só na tela, marcada com ⚠, e o CartoLab avisa antes de exportar. As camadas do IBGE usam sempre esse modo.
- **Projeto salvo.** As camadas ao vivo são guardadas no projeto e na recuperação da sessão, e aceitam desfazer e refazer. Versões anteriores do CartoLab abrem o projeto sem elas.
- **Servidores lentos.** O limite para receber a lista de camadas passou de 45 para 90 segundos, com aviso de demora e botão Cancelar.
- **Lista de camadas guardada.** Depois da primeira conexão, a lista abre na hora, sem consultar o servidor. A data aparece ao lado, com o botão *Atualizar*. São guardados até 12 serviços; endereços com chave de acesso não são guardados.
- **Limites.** A camada ao vivo é uma imagem para consulta visual: não serve para medir, somar áreas ou cruzar dados. Para isso, baixe as feições por WFS. As camadas ao vivo não vão para o mapa web exportado.

## Novidades da versão 4.2: serviços brasileiros

- **Camadas do IBGE para ver na tela.** Em Arquivo › Adicionar serviço web, o botão *IBGE (só ver)* traz uma lista pronta: solos, geomorfologia, geologia e vegetação (1:250.000), solos e relevo do Tocantins (1:1.000.000), biomas, climas, potencialidade agrícola, municípios, hidrografia e transportes. O CartoLab pede antes uma imagem de teste e, se o servidor recusar, avisa e mantém o fundo atual. A camada entra no mapa, com legenda no painel (até a versão 4.2, como imagem de fundo). Serve só para verificação: não entra no layout, na exportação nem no mapa web.
- **Outros servidores WMS que recusam a conexão:** quando a conexão falha, dá para escrever o nome da camada e vê-la do mesmo modo.
- **Orientação quando um servidor conhecido falha** (IBGE, Embrapa e MMA), com o caminho alternativo.
- **Lista de sugestões corrigida.** O endereço do MMA estava incompleto e saiu da lista. As unidades de conservação estão no serviço do INPE, uma camada por bioma.
- **Imagem colorida do STAC**: um valor 0 isolado em uma das cores não vira mais ponto sem dado.

## Novidades da versão 4.1: fontes confiáveis

- **WFS e OGC API Features completos.** Muitos servidores limitam cada resposta (por exemplo, a 1.000 feições). O CartoLab pede as páginas seguintes até o total ou o máximo escolhido. Quando falta alguma feição, mostra "recebidas X de Y", explica o motivo e acrescenta "(parcial)" ao nome da camada. Uma camada parcial não serve para somar áreas nem contar feições.
- **Uma conexão por vez.** Uma resposta atrasada não aparece mais sob o endereço de outro servidor. A janela mostra os segundos de espera e permite cancelar. Trocar de catálogo STAC limpa as cenas do anterior.
- **Cancelar interrompe a rede**, inclusive no meio de uma cena, de um mosaico ou de uma camada em páginas.
- **Bandas do red edge com nomes próprios** (REDEDGE1, REDEDGE2 e REDEDGE3), também quando o catálogo usa um só nome para as três. A B8A do Planetary Computer passa a ser NIR (8A).
- **Zero deixa de ser apagado em altitude, classes e índices.** Sem declaração do catálogo ou do arquivo, 0 só é "sem dado" em bandas ópticas, termais e de radar.
- **STAC 1.1**: escala, deslocamento e sem dado lidos no novo formato. Antes, uma cena Landsat nesse formato entrava sem conversão para reflectância.
- **Imagens com várias bandas** (cor verdadeira, NAIP) entram completas.
- **GeoTIFF com 1 a 31 bits por pixel** (4.1.1): cenas Sentinel-2 do Planetary Computer gravadas com 15 bits, câmeras de 12 bits e máscaras de 1 bit.
- **Avisos de lista cortada**: 400 camadas por vez nos serviços web e 300 cenas na busca STAC.
- **Abrir pasta** aceita também GeoTIFF, JPEG 2000, HGT e GeoPackage. Arquivos de mesmo nome em subpastas diferentes, ou `area.shp` ao lado de `area.tif`, não se misturam mais.
- **Chave de acesso** do catálogo só fica gravada se você marcar *lembrar neste computador*. A chave gravada por versões anteriores é apagada ao abrir a janela.

## Novidades da versão 4.0: escala e novos recursos

### Cena inteira, sem reduzir o pixel
- **Classificação em blocos**: uma cena Sentinel-2 inteira (10.980 × 10.980 pixels de 10 m) é classificada na resolução original, em blocos de 1.024 × 1.024 lidos do arquivo sob demanda. Áreas, pontos de validação e a exatidão ponderada por área usam a resolução total; o mapa sai como GeoTIFF otimizado (COG). Numa cena sintética de 120 milhões de pixels, o MaxVer levou 59 s.
- **WebAssembly e vários núcleos**: MaxVer, Mahalanobis, distância mínima, SAM, Random Forest, gradient boosting e rede MLP rodam em núcleos compilados (até 6,6 vezes mais rápidos que o JavaScript, com o mesmo mapa) e dividem os pixels entre os núcleos do processador.

### JPEG 2000 (Sentinel-2 SAFE)
- Abre as bandas `.jp2` do Sentinel-2 (níveis 1C e 2A) e outros JPEG 2000 georreferenciados (GeoJP2 ou GMLJP2, com as mesmas regras do GDAL). Ao abrir um pacote SAFE inteiro (.zip), pergunta quais bandas abrir.
- Bandas grandes são lidas num nível reduzido do próprio JPEG 2000 (por exemplo, 20 m para as bandas de 10 m), ou recortadas na área de interesse em resolução total.
- **Raster › Converter JPEG 2000 em COG**: decodifica em resolução total e grava GeoTIFF otimizado sem perdas, para a classificação da cena inteira.

### Transformações espectrais (menu Raster)
- **Componentes principais (PCA)**, por covariância ou correlação, com autovalores, variância explicada e cargas.
- **Tasseled Cap** (brilho, verdor e umidade) com os coeficientes publicados: Sentinel-2 (Shi e Xu, 2019), Landsat 8/9 OLI (Baig et al., 2014; Zhai et al., 2022) e Landsat 7 ETM+ (Huang et al., 2002). As bandas são reconhecidas pelo nome; o aviso indica quando o nível de processamento difere do usado na derivação.
- **Mistura espectral linear** (Shimabukuro e Smith, 1991): imagens-fração e RMSE, sem restrição, com soma 1 ou totalmente restrita (FCLS, Heinz e Chang, 2001); membros de referência clicados no mapa ou tirados de polígonos.

### Segmentação e classificadores
- **SLIC** (Achanta et al., 2012) e **multirresolução** (Baatz e Schäpe, 2000, como no eCognition), além do crescimento de regiões, na etapa 2 da classificação.
- **Gradient boosting** por histogramas (como LightGBM e XGBoost) e **rede neural MLP** treinada no navegador, ambos com parada antecipada, probabilidades por classe, importância das bandas e ajuste de parâmetros por validação cruzada espacial.
- **Modelos ONNX**: aplica modelos treinados fora do CartoLab (scikit-learn, LightGBM, PyTorch…), inclusive na cena inteira em blocos. No scikit-learn, exporte com `skl2onnx.to_onnx(modelo, X[:1].astype("float32"), options={id(modelo): {"zipmap": False}})`.

## Novidades da versão 3.1

### Ponte para o QGIS

Recursos para o aluno passar do CartoLab ao QGIS com menos estranhamento.

**1. Menu de contexto da camada.** Clique direito (ou toque longo no celular) numa camada do painel Camadas:
Zoom para a camada · Abrir tabela de atributos (F6) · Alternar edição · Salvar edições ·
Exportar › Salvar feições como… (GeoPackage, Shapefile, GeoJSON, KML) · Propriedades… · Renomear camada… · Remover camada.
Os nomes são os do QGIS em português. Clique duplo na camada leva às Propriedades (painel Estilo da camada), como no QGIS.

**2. Edição explícita, como no QGIS.** Botões **Alternar edição** (lápis) e **Salvar edições** na barra do mapa e no menu Editar.
A camada em edição fica destacada em amarelo, com um lápis ao lado do nome.
Ao desligar a edição com alterações, o programa pergunta: *Salvar edições*, *Descartar* ou *Cancelar*.
*Descartar* devolve a camada ao estado da última vez em que foi salva.
Desenhar, Editar geometria e editar uma célula da tabela ligam a edição sozinhos, com um aviso que explica o passo do QGIS.
Só uma camada fica em edição por vez. Para editar outra com alterações pendentes, é preciso salvar ou descartar antes.

**3. Janela Propriedades da camada, com as abas do QGIS.** Abre com clique duplo na camada ou pelo menu de contexto › Propriedades…
- *Informações*: tipo, número de feições ou tamanho da imagem, campos, SRC de origem e do projeto, extensão.
- *Fonte*: nome da camada, SRC de origem e do projeto, com o botão Conferir o SRC.
- *Simbologia* e *Rótulos*: o mesmo painel Estilo da camada, dividido em duas abas. As alterações valem na hora.
- *Campos*: lista de campos com Novo campo, Remover campo, Calculadora de campo e Calcular área.
O painel lateral continua funcionando como antes. Criar, remover ou calcular campos, também pela tabela de atributos, liga a edição da camada, como no QGIS.

**4. Caixa de ferramentas de processamento** (Ferramentas › Caixa de ferramentas, botão na barra do mapa ou Ctrl+Alt+T, como no QGIS).
Lista os 75 algoritmos dos menus Geoprocessamento, Vetor e Raster, em grupos, com busca. A busca aceita o nome do CartoLab ou o nome do algoritmo no QGIS em inglês, como aparece nos tutoriais (ex.: *convex hull*, *clip*, *zonal statistics*). Guarda os 5 usados recentemente. A lista é montada a partir dos menus: um algoritmo novo num menu aparece sozinho na caixa.

**5. SRC na barra de status.** Mostra o código EPSG e, com um clique, abre a conferência do SRC do projeto, como o botão do canto inferior direito do QGIS.

**6. Modo QGIS** (Ferramentas › Modo QGIS; desligado por padrão, a escolha fica guardada no navegador).
- Edição estrita: desenhar, editar vértices, mudar a tabela ou os campos só com a edição ligada antes em *Alternar edição*. No modo normal, a edição liga sozinha.
- Caixa de ferramentas aberta ao lado do mapa (em telas largas).
- Dicas “No QGIS:” nos botões principais, ao parar o mouse.
- Etiqueta azul “Modo QGIS” no cabeçalho; um clique nela desliga o modo.

**7. Classificação supervisionada: amostra com um clique.** Na etapa Amostras, a opção *Forma da amostra* oferece, além do polígono livre, quadrados de 2 × 2 (4), 3 × 3 (9), 4 × 4 (16), 5 × 5 (25) ou 6 × 6 (36) pixels. Um clique cria o quadrado centrado no ponto, alinhado à grade de pixels da imagem (sem pixels cortados) e empurrado para dentro junto às bordas. Uma prévia tracejada acompanha o cursor. Ctrl+Z desfaz a última amostra. No modo QGIS, a camada de amostras não exige ligar a edição antes, para não travar o passo a passo da classificação.

Também: ao abrir um painel de ferramenta sobre o mapa (Classificação, Terreno, Hidrologia, Interpolação), a caixa de ferramentas se recolhe para não cobri-lo.

**8. Atalho F6** abre a tabela de atributos da camada ativa, como no QGIS.

**Correção:** cancelar com Esc a edição de uma célula da tabela gerava um erro interno (presente até a 3.0.14).

### Ferramentas de sensoriamento remoto e da disciplina

Pedidas pelo plano da disciplina Sensoriamento Remoto e SIG (2027/01), na ordem das semanas em que são usadas.

**9. Nível de processamento das cenas** (semana 3). Na busca STAC, abaixo da coleção, aparece se ela é de nível 2 (reflectância de superfície, já corrigida), de nível 1 (topo da atmosfera, sem correção), radar ou cubo de dados. Ao carregar a cena, o aviso se repete e o nível fica nas Propriedades da camada › Informações. Para arquivos, o nível é reconhecido pelo nome (ex.: `MSIL1C`, `MSIL2A`, `L1TP`, `L2SP`).

**10. Raster › Correção atmosférica simples (DOS)** (semana 3). Subtração do pixel escuro (Chavez, 1988): em cada banda, desconta o valor dos 0,01 %, 0,1 % ou 1 % pixels mais escuros, ou o mínimo; opção DOS1 (1 % de reflectância no objeto escuro). Cria uma camada nova e mostra, num gráfico por comprimento de onda, quanto foi descontado de cada banda, para ligar ao espalhamento de Rayleigh. Avisa quando a imagem já é de nível 2.

**11. Perfil espectral do pixel** (semanas 4, 12 e 13). Raster › Perfil espectral de pixels, ou o botão *Perfil espectral* no Identificar. Gráfico do valor de cada banda pelo comprimento de onda, com as faixas do visível, do NIR e do SWIR e as bandas de absorção do vapor d’água; até 8 pontos com nome (soja, solo, água…); exporta CSV. O comprimento de onda é reconhecido nos nomes das bandas do STAC (BLUE, NIR, SWIR16…) e nos nomes B02…B12 (Sentinel-2) ou B1…B7 (Landsat).

**12. Serviços web brasileiros.** Na lista de Serviços web entram as massas d’água da ANA, além de IBGE, Embrapa, INPE e CAR, que já estavam. O acesso pelo navegador depende de o servidor liberar o CORS: teste cada um antes da aula.

**13. Raster › Filtragem espacial** (semana 11). Média, gaussiano, mediana, moda (maioria, para limpar a classificação), passa-alta, Laplaciano, Sobel e núcleo personalizado, em janelas de 3 × 3, 5 × 5 ou 7 × 7. A janela mostra a matriz de pesos e uma prévia lado a lado (original e filtrada) do centro da vista. Filtra uma banda ou todas.

**14. Classificação: quadro de comparação e gama do SVM** (semana 13). Cada classificação supervisionada entra num quadro com método, parâmetros, exatidão, Kappa e Kappa nos pontos de validação; a melhor rodada fica destacada; exporta CSV. No SVM, o gama (γ) do núcleo RBF pode ser ajustado; vazio usa o padrão 1 ÷ número de bandas.

**15. Raster › Detecção de mudanças entre duas datas** (semana 14). dNBR (queimadas, com as classes de severidade do USGS) ou dNDVI (perda e ganho de vegetação): escolhe as bandas de cada data, calcula antes − depois, classifica e dá a área de cada classe em hectares (CSV). O NBR entrou também na calculadora de índices.

**16. Atividades: prazo de entrega.** Ao criar a atividade, o professor pode definir o prazo. O aluno vê no painel da atividade quanto falta e, ao entregar, se a entrega será registrada como atrasada. O arquivo de entrega leva o prazo e a situação. Na correção em lote, cada entrega mostra *no prazo* ou *atrasada (tempo)*, e o CSV de notas ganha as colunas prazo e situação.

**17. Ajuda › Roteiros da disciplina.** Painel flutuante sobre o mapa (arrasta pela barra de título, recolhe com –, lembra a posição; no celular fica numa faixa no rodapé) com o passo a passo das práticas de cada semana do plano (Atividade CAR, Atividades CartoLab 1 a 5, campo, classificação, mudanças…), com caixa para marcar o passo feito e um botão *Abrir* que leva à ferramenta. O progresso fica guardado no navegador. A configuração institucional (`cartolab.config.json`) pode trocar os roteiros pela chave `roteiros` (`{"titulo": "...", "semanas": [{"s": 1, "t": "...", "p": [["passo", "ação"], ...]}]}`; ação: `#idDoBotao`, `ras:chave`, `vec:chave` ou `tab:lay`).

**18. Raster › Temperatura de superfície (Landsat)** (semanas 2 e 16). Converte a banda térmica do Landsat 8/9 Coleção 2 nível 2 em °C: ST_B10 de arquivo (números digitais × 0,00341802 + 149 − 273,15) ou LWIR11 do STAC (já em kelvin). Detecta a unidade pela média da banda.

**19. Radar Sentinel-1 na busca STAC** (semanas 2 e 14). A coleção `sentinel-1-rtc` do Planetary Computer entra na lista; a busca não filtra nuvens; ao carregar, VV e VH passam para decibéis e a camada abre como composição VV, VH, VV − VH.

**20. Acesso do professor (ID e senha).** Ferramentas › Entrar como professor. Só com o professor conectado aparecem *Atividade: criar ou editar* e *Atividade: corrigir entregas*. A senha não é guardada: dela se deriva uma chave (PBKDF2-SHA-256, 150 mil iterações, sal tirado do ID) que fica só na sessão da aba. O mesmo ID e a mesma senha valem em qualquer computador; no primeiro acesso de um ID num navegador, a senha é pedida duas vezes (mínimo de 8 caracteres). Não há recuperação de senha.
- Toda atividade criada leva o ID do professor, um verificador da senha e uma assinatura (HMAC-SHA-256) do enunciado, das etapas, dos critérios e do prazo. Só o dono abre o editor de uma atividade já criada; outro professor, ou um aluno que crie o próprio acesso, recebe a mensagem “Atividade de outro professor”.
- **Correção protegida:** só corrige com a atividade do professor aberta (sem ela, o CartoLab pede para abri-la) e recusa uma atividade aberta cuja assinatura não confere. A nota usa sempre os critérios e o prazo da cópia do professor.
- **Atividade alterada:** cada entrega mostra se a atividade dentro dela está *original*, *alterada pelo aluno*, *sem assinatura* (arquivo antigo) ou *de outro professor*; o CSV de notas ganha a coluna `atividade`.
- Limite: sem servidor, os critérios continuam dentro do arquivo da atividade (para o aluno poder usar *Conferir*); um aluno com conhecimento técnico consegue lê-los, mas não consegue alterá-los sem que a correção perceba.
- Correção: *Novo projeto* agora também fecha a atividade e a entrega do projeto anterior.

Todas as ferramentas novas aparecem na Caixa de ferramentas, com o nome equivalente no QGIS.

O código novo está no fim do `index.html`, nos blocos `<script id="qgisPonte">` e `<script id="srFerramentas">` (cópias legíveis em `tools/qgis_ponte.js` e `tools/sr_ferramentas.js`). Depois de editar uma cópia legível, rode `python3 tools/montar.py` para atualizar o `index.html`.

## Instalar

**No computador:** abra o endereço no Google Chrome ou no Microsoft Edge e clique em **Instalar** (no CartoLab ou no ícone da barra de endereço). O CartoLab ganha ícone na área de trabalho, abre em janela própria e funciona sem internet. Depois de instalado, arquivos `.cartolab`, `.geojson`, `.gpkg`, `.kml`, `.kmz`, `.gpx`, `.tif`, `.zip` e `.dxf` podem ser abertos com ele pelo menu *Abrir com* do sistema.

**No celular (Android):** abra o endereço no Chrome e use **Adicionar à tela inicial / Instalar aplicativo**. No iPhone, use o Safari e **Compartilhar › Adicionar à Tela de Início**. A coleta de campo (Ferramentas › Coleta de campo) usa o GPS do aparelho, o que só funciona pelo endereço https acima ou pelo aplicativo instalado.

No Firefox o CartoLab funciona normalmente como página, mas o Firefox não instala aplicativos web.

**Sem internet no laboratório:** baixe o `index.html`, renomeie para `CartoLab.html` e abra com dois cliques. Nesse modo, o botão **Instalar** gera um instalador (.bat para Windows ou .sh para Linux) que cria o atalho na área de trabalho. O GPS da coleta de campo não funciona com o arquivo aberto localmente.

## Primeiros passos

1. Use **Arquivo › Abrir dados** ou arraste os arquivos para a janela (para shapefile, selecione .shp, .shx, .dbf, .prj e .cpg juntos, ou o .zip).
2. Confira o sistema de referência do projeto, na barra superior.
3. No painel **Estilo da camada**, escolha as classes e as cores.
4. Na aba **Layout**, ajuste a folha, a escala e os elementos do mapa.
5. Clique em **Verificar mapa** e exporte em **PDF**.

O menu **Ajuda › Como usar** traz o guia completo.

## Configuração institucional (opcional)

Para personalizar o CartoLab para uma instituição (nome e logotipo no layout, autoria padrão, SRC padrão, mapas de fundo, serviços WMS/WFS e catálogos STAC), use **Ajuda › Configuração institucional**, clique em **Baixar cartolab.config.json** e envie esse arquivo para a raiz deste repositório. Ele passa a valer para todos que acessarem o endereço. Sem esse arquivo, o CartoLab funciona normalmente.

## Publicar uma nova versão

1. Substitua o `index.html` pela nova versão.
2. Aumente o número da versão em **dois lugares**: `APP_VERSION` no `index.html` e `VERSION` no `sw.js` (devem ser iguais, por exemplo `3.0.0` → `3.1.0`).
3. Faça o commit. Na próxima vez que abrirem o CartoLab com internet, os usuários verão o aviso **"Nova versão disponível — Atualizar agora"**.

## Testes

Antes de publicar uma versão que mexa na classificação ou na leitura de imagens, rode na raiz do repositório:

```
node tools/testes/rodar.js
node tools/testes/fontes.js
node tools/testes/bits.js
node tools/testes/cog.js
node tools/testes/jp2.js PASTA
```

O primeiro extrai os algoritmos do `index.html` e confere, em cenas sintéticas de verdade conhecida, a exatidão de cada classificador, o viés da estimativa de área (Olofsson et al., 2014), os limiares de rejeição, a validação cruzada espacial, o ISODATA, o modelo salvo, a igualdade entre os núcleos WebAssembly e o JavaScript, a segmentação (SLIC e multirresolução), a PCA, os coeficientes do Tasseled Cap e a mistura espectral. O segundo grava COGs e os confere com o GDAL. O terceiro compara o georreferenciamento lido dos arquivos JPEG 2000 de PASTA com o do GDAL, guardado em `PASTA/gdal.json` (os arquivos de exemplo do GDAL, em `autotest/gdrivers/data/jpeg2000`, servem). Todos saem com erro se algo falhar.

Depois de mudar `tools/wasm/nucleos.c`, recompile com `python3 tools/wasm/compilar.py` (precisa do clang com destino `wasm32`): o módulo é embutido no `index.html`. Extensões em `tools/*.js` não substituem funções da classificação: registram ganchos com `clsHook` (veja o comentário no `index.html`).

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | O aplicativo completo |
| `manifest.webmanifest` | Nome, ícones e associações de arquivo para a instalação |
| `sw.js` | Cópia offline e atualizações |
| `tools/qgis_ponte.js`, `tools/sr_ferramentas.js`, `tools/sr_transformacoes.js`, `tools/jp2.js` | Cópias legíveis dos blocos de código no fim do `index.html` (ponte para o QGIS, ferramentas de sensoriamento remoto, transformações espectrais, JPEG 2000) |
| `tools/montar.py` | Copia as cópias legíveis de `tools/` para dentro do `index.html` |
| `tools/testes/rodar.js` | Testes de regressão dos algoritmos de classificação, com cenas sintéticas de verdade conhecida |
| `tools/testes/cog.js` | Teste da exportação COG (conferida pelo GDAL, se houver Python com rasterio e rio-cogeo) |
| `tools/testes/fontes.js` | Testes das fontes de dados (WFS, OGC API, STAC e abertura de pastas), com servidores simulados |
| `tools/testes/bits.js` | Teste da leitura de GeoTIFF com amostras compactadas, comparada ao GDAL |
| `tools/testes/jp2.js` | Teste do georreferenciamento JPEG 2000, comparado ao do GDAL |
| `tools/wasm/nucleos.c`, `tools/wasm/compilar.py` | Núcleos de classificação em C e o script que os compila para WebAssembly e os embute no `index.html` |
| `malha_municipal_CartoLab.json` | Malha municipal do IBGE para os quadros de localização do layout (carregada automaticamente) |
| `cartolab.config.json` | Opcional: configuração institucional |
| `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Ícones do aplicativo |
| `cartolab.svg`, `cartolab-pequeno.svg` | Logotipo em vetor |

## Dados e serviços de terceiros

As imagens de fundo e os serviços web vêm de provedores externos, exigem internet e seguem os termos de uso de cada um. O crédito é impresso automaticamente no mapa exportado.

- Esri World Imagery e World Topo Map: © Esri e fornecedores de dados
- Sentinel-2 cloudless: © EOX IT Services (dados Copernicus Sentinel)
- OpenStreetMap: © colaboradores do OpenStreetMap
- Malha municipal e tabela de módulos fiscais: IBGE e INCRA

Bibliotecas baixadas do jsDelivr só quando usadas (os dados não saem do aparelho):

- [OpenJPEG](https://github.com/uclouvain/openjpeg) (licença BSD de 2 cláusulas), compilado para WebAssembly no pacote [@cornerstonejs/codec-openjpeg](https://www.npmjs.com/package/@cornerstonejs/codec-openjpeg) (MIT): leitura de JPEG 2000
- [ONNX Runtime Web](https://onnxruntime.ai/) (Microsoft, MIT): aplicação de modelos ONNX

## Autoria

Desenvolvido pelo Prof. DSc. Jacinto Pereira Santos, docente do curso de Agronomia da Universidade Federal do Tocantins (UFT), Câmpus Universitário de Gurupi, com o apoio da inteligência artificial Claude, da Anthropic.

## Licença

Copyright (C) 2026 Jacinto Pereira Santos.

O CartoLab é software livre, distribuído sob a **Licença Pública Geral GNU, versão 3 ou, a seu critério, qualquer versão posterior** (GPL-3.0-or-later). Pode ser usado para qualquer finalidade, estudado, modificado e redistribuído, desde que:

- o aviso de copyright e a indicação de autoria sejam mantidos;
- cópias e versões modificadas sejam distribuídas sob a mesma licença (GPL versão 3 ou posterior), acompanhadas do código-fonte;
- as versões modificadas identifiquem as alterações feitas e a data.

O programa é fornecido sem qualquer garantia. O texto completo está no arquivo [LICENSE](LICENSE) e em <https://www.gnu.org/licenses/gpl-3.0.html>.

As versões até a 3.0.6 foram publicadas sob a licença MIT; a partir da 3.0.7, o CartoLab é distribuído sob a GPL-3.0 ou posterior. Componentes de terceiros incluídos no aplicativo (polygon-clipping e splaytree, licença MIT) mantêm suas licenças originais, compatíveis com a GPL.
