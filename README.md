# CartoLab — Editor de Mapas Temáticos

Editor leve de mapas temáticos para o ensino de Sensoriamento Remoto e SIG. Leva o aluno do resultado da classificação (SPRING ou outro software) até o mapa final, tecnicamente correto e pronto para impressão.

Roda no navegador, inclusive em computadores antigos, e funciona sem internet depois do primeiro acesso. Os dados são processados só no computador do usuário: nenhum arquivo é enviado a servidor algum.

**Acesse:** `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` *(substitua pelo endereço do seu GitHub Pages)*

## Funcionalidades

- Importa **Shapefile** (arquivos soltos, pasta inteira ou .zip), **GeoJSON** e **DXF**
- Trabalha em **SIRGAS 2000 / UTM**; converte SAD69 e Córrego Alegre com os parâmetros do IBGE
- Simbologia por símbolo único, **categorias** (classes de uso e cobertura) ou **valores** (Jenks, intervalos iguais, quantis, desvio padrão, manual), com hachuras e rótulos
- Tabela de atributos editável e cálculo de área em hectares
- Edição de vértices e exclusão de feições, com desfazer
- **Imagem de fundo** (Esri satélite, Esri topográfico, OpenStreetMap ou servidor XYZ) para conferir o georreferenciamento
- Layout de A4 a A0, com moldura nas margens da ABNT, título, legenda, escala numérica e gráfica com talão, seta norte com convergência meridiana, grade UTM ou geográfica, textos, logotipo e tabela de área por classe
- **Verificador cartográfico** que aponta elementos obrigatórios ausentes
- Exporta **PDF vetorial**, **PNG** (150 a 600 dpi) e **SVG**; salva o projeto em arquivo `.cartolab`

## Instalar no computador

1. Abra o endereço do CartoLab no **Google Chrome** ou no **Microsoft Edge**.
2. Clique em **Instalar**, no próprio CartoLab ou no ícone de instalação da barra de endereço.
3. O CartoLab ganha um ícone na área de trabalho e no menu iniciar, abre em janela própria e funciona sem internet.

Depois de instalado, arquivos `.cartolab`, `.geojson`, `.zip` e `.dxf` podem ser abertos com o CartoLab pelo menu *Abrir com* do sistema (Chrome/Edge).

No Firefox o CartoLab funciona normalmente como página, mas o Firefox não instala aplicativos web.

**Sem acesso à internet no laboratório?** Baixe o arquivo `index.html`, renomeie para `CartoLab.html` e abra com dois cliques. Nesse modo, o botão **Instalar** gera um instalador (.bat para Windows ou .sh para Linux) que cria o atalho na área de trabalho.

## Primeiros passos

1. No SPRING, exporte o plano de informação vetorial em **Shapefile**.
2. No CartoLab, use **Abrir pasta** (ou selecione todos os arquivos do shapefile juntos: .shp, .shx, .dbf, .prj e .cpg).
3. No painel **Estilo**, confira as classes e as cores.
4. Na aba **Layout**, ajuste a folha, a escala e os elementos do mapa.
5. Clique em **Verificar mapa** e exporte em **PDF**.

O botão **Ajuda** dentro do aplicativo traz o guia completo.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (por exemplo, `cartolab`), público.
2. Envie os arquivos para a raiz do repositório: **Add file › Upload files**, clique em *choose your files*, selecione **todos** os arquivos (Ctrl+A) e clique em **Commit changes**. Não há pastas: são 9 arquivos soltos.
3. Em **Settings › Pages**, na seção *Build and deployment*, escolha **Source: Deploy from a branch**, **Branch: main** e pasta **/ (root)**. Clique em **Save**.
4. Em um ou dois minutos o site fica disponível em `https://SEU-USUARIO.github.io/cartolab/`. Atualize o link no início deste README.

## Publicar uma nova versão

1. Substitua o `index.html` pela nova versão.
2. Aumente o número da versão em **dois lugares**: `APP_VERSION` no `index.html` e `VERSION` no `sw.js` (por exemplo, de `1.0.0` para `1.1.0`).
3. Faça o commit. Na próxima vez que abrirem o CartoLab com internet, os usuários verão o aviso **"Nova versão disponível — Atualizar agora"**.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | O aplicativo completo (interface, leitura de arquivos, projeções, layout e exportação) |
| `manifest.webmanifest` | Nome, ícones e associações de arquivo para a instalação |
| `sw.js` | Cópia offline e atualizações |
| `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Ícones do aplicativo |

## Imagens de fundo

As imagens de fundo vêm de serviços de terceiros, exigem internet e seguem os termos de uso de cada provedor. O crédito é impresso automaticamente no mapa exportado.

- Esri World Imagery e World Topo Map: © Esri e fornecedores de dados
- OpenStreetMap: © colaboradores do OpenStreetMap

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
