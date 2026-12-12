# CartoLab — SIG e Cartografia

Sistema de informação geográfica no navegador, do dado ao mapa final. Feito para o ensino, a pesquisa e a extensão em Sensoriamento Remoto, Geoprocessamento e Cartografia: abre vetores e imagens de satélite, faz análises espaciais, de terreno e de imagem, trata dados do Cadastro Ambiental Rural e produz mapas tecnicamente corretos, prontos para impressão.

Roda no navegador, inclusive em computadores antigos e no celular, e funciona sem internet depois do primeiro acesso. Os dados são processados só no aparelho do usuário: nenhum arquivo é enviado a servidor algum.

**Acesse:** <https://santosjp10.github.io/cartolab/>

Versão atual: **3.0.14**

## Funcionalidades

**Dados**
- Abre Shapefile (arquivos soltos, pasta inteira ou .zip), GeoPackage, GeoJSON, KML/KMZ, GPX, CSV com coordenadas (inclusive em graus, minutos e segundos), DXF e GeoTIFF (inclusive comprimido em LZW, Deflate, ZSTD, JPEG e WebP)
- Download de dados vetoriais do OpenStreetMap (estradas, hidrografia, edificações, uso do solo, pontos de interesse ou qualquer etiqueta `chave=valor`) pela API Overpass, como o OSM Downloader do QGIS
- Serviços web WMS, WMTS, WFS e OGC API; busca de imagens de satélite em catálogos STAC (Sentinel-2, Landsat e outros), com mosaico
- Exporta Shapefile, GeoPackage, GeoJSON, KML/KMZ, GPX, CSV, DXF e GeoTIFF; projeto e estilos para o QGIS (.qgz, QML, SLD)
- Trabalha em SIRGAS 2000 (UTM, Albers e Policônica); converte SAD69 e Córrego Alegre com os parâmetros do IBGE

**Análise**
- Geoprocessamento vetorial: buffer, recorte, diferença, interseção, dissolver, união, seleção por atributos e por localização, estatística espacial, Voronoi, Kernel
- Raster: índices espectrais (NDVI, NDWI, SAVI, EVI…), calculadora raster, reclassificação, classificação supervisionada e não supervisionada, estatística zonal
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

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | O aplicativo completo |
| `manifest.webmanifest` | Nome, ícones e associações de arquivo para a instalação |
| `sw.js` | Cópia offline e atualizações |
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
