# reels-kit

Uma skill do Claude Code que faz vídeos verticais (1080 x 1920) com código, para quem vende com Reels no Instagram e não quer editar vídeo.

English: [README.md](README.md)

![De um número a um vídeo vertical. Três quadros do filme de demonstração: a perda, a prova e o ganho](assets/cover.png)

Dê um número e uma frase, e o Claude vai:

1. **Escrever.** Um roteiro com gancho, prova e uma chamada no final, com a fonte de cada número.
2. **Desenhar.** Cada quadro do vídeo em código, com as suas cores e a sua letra.
3. **Renderizar.** O Chrome desenha os quadros e o ffmpeg faz o MP4.
4. **Conferir.** Scripts leem o gancho, os cortes, as palavras na tela e o som, e dizem o que falhou.

O vídeo é feito no seu computador. Sem editor de vídeo. Sem serviço de vídeo. Sem chave de API para renderizar.

![O filme de demonstração: um número, um contador que corre, um mostrador, um gráfico que quebra, um antes e depois e o cartão final](assets/demo.gif)

Este é o `examples/moves-demo`, 17,43 s, feito com a marca de exemplo. O texto dele está em inglês. Os números são inventados, e o último cartão diz isso.

## Por que isso existe

Um vídeo curto precisa de gancho, de cortes no ritmo e de palavras que cabem no celular. Eu queria um script que conferisse isso antes de eu postar. É o que eu uso. É para o vendedor ou consultor que já trabalha no Claude Code e quer um vídeo que um script consegue conferir e mudar.

## O que você precisa

- Windows 11. Eu testei este kit só no Windows 11. Para esta versão pública eu rodei a instalação, a renderização do filme de demonstração, as checagens e o analisador de ritmo. Também rodei a skill uma vez em uma sessão nova do Claude Code: ela fez um vídeo de 15,5 segundos com música e efeitos, e as checagens passaram. Não rodei a voz do Edge, a conferência de uma voz nem as legendas com o modelo de fala.
- [Claude Code](https://claude.com/claude-code)
- [Git para Windows](https://git-scm.com/download/win), que traz o Git Bash
- [Node.js](https://nodejs.org) 20 ou mais novo
- [Python](https://www.python.org/downloads/) 3.9 ou mais novo
- [Google Chrome](https://www.google.com/chrome/)
- [ffmpeg](https://ffmpeg.org/download.html)
- [uv](https://docs.astral.sh/uv/), só para a voz do Edge, para conferir uma voz e para as legendas
- Um número verdadeiro do seu trabalho, e de onde ele vem

## Instalação

Estes comandos vão em uma janela do PowerShell. Se isso é novo para você, comece em [Nunca usou um terminal?](#nunca-usou-um-terminal).

**1. Os programas.** Deixe de fora as linhas dos programas que você já tem. Depois feche a janela e abra uma nova: a janela antiga não encontra um programa novo.

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Python.Python.3.12 -e
winget install --id Google.Chrome -e
winget install --id Gyan.FFmpeg.Essentials -e
```

**2. A skill.**

```powershell
git clone https://github.com/gobels2/reels-kit "$env:USERPROFILE\.claude\skills\reels-kit"
cd "$env:USERPROFILE\.claude\skills\reels-kit"
powershell -ExecutionPolicy Bypass -File scripts\install-engine.ps1
```

Quando deu certo, a última linha começa com `engine ready: Take One 43fd27b`.

**3. O teste.** Este comando renderiza o filme de demonstração e confere o tamanho e a duração. Leva alguns minutos, e a primeira vez baixa um pacote do npm.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\smoke.ps1
```

Quando deu certo, aparece `smoke: pass`, e a última linha é o caminho do MP4.

### Nunca usou um terminal?

**Windows**

1. Aperte a tecla Windows, digite `powershell` e aperte Enter. Uma janela abre.
2. Copie o bloco do passo 1, clique com o botão direito na janela para colar e aperte Enter. Diga sim quando um instalador perguntar.
3. Feche a janela. Abra uma nova, como na linha 1.
4. Copie o bloco do passo 2, cole e aperte Enter. Espere a linha que começa com `engine ready`.
5. Na mesma janela, copie o bloco do passo 3, cole e aperte Enter. Espere o `smoke: pass`.
6. Se você fechou a janela entre o passo 2 e o passo 3, cole primeiro a linha que começa com `cd`.

**macOS e Linux**

Os scripts foram escritos para rodar lá também, e eu não testei lá. Em um terminal:

```bash
git clone https://github.com/gobels2/reels-kit ~/.claude/skills/reels-kit
cd ~/.claude/skills/reels-kit
bash scripts/install-engine.sh
```

## Como usar

Abra uma sessão nova do Claude Code e escreva:

```
/reels-kit um vídeo vertical sobre as 34 horas por mês que a gente gasta redigitando pedidos
```

Na primeira vez, o Claude pergunta o que falta para as suas configurações, como o texto da chamada, os nomes que nunca podem aparecer e a sua marca. Diga também a pasta de trabalho e o idioma, ou ele usa os valores de exemplo (`~/reels-workspace` e inglês). As configurações ficam em `kit/config.json`, que o git ignora. O Claude mostra o roteiro antes de fazer o vídeo.

O vídeo pronto e a capa vão para a pasta `done` da sua pasta de trabalho (`~/reels-workspace/done` com as configurações de exemplo).

O `"language"` no `kit/config.json` também decide como um número é escrito: 5,678 e 0.5 com `"en"`, 5.678 e 0,5 com `"pt-BR"`.

Para fazer o filme de demonstração sem o Claude, abra o Git Bash na pasta da skill:

```bash
source kit/env.sh
bash kit/new-reel.sh my-first-reel --from examples/moves-demo
cd "$REELS_WS/$(date +%F)-my-first-reel"
node hook-check.mjs
node export.mjs 30 out/reel.mp4
```

Para medir o ritmo de um vídeo que você tem:

```bash
python kit/breakdown.py video.mp4 --sheet
```

Ele mostra os cortes, a duração das cenas e quanto da imagem muda em cada segundo. Com `--sheet`, ele também grava uma imagem com o quadro depois de cada corte. Veja [docs/rhythm.md](docs/rhythm.md) (em inglês).

### A sua marca

Copie `brands/example`, mude `brand.js`, `BRAND.md` e `NUMBERS.md`, e aponte `"brand"` no `kit/config.json` para a sua cópia. O `NUMBERS.md` guarda cada número que um vídeo pode usar, com a fonte. As linhas do exemplo são amostras.

### Um narrador

A voz é opcional. Existem dois caminhos:

- **A sua própria voz.** Grave um arquivo para cada linha. Nada sai do seu computador.
- **Uma voz do Edge, pelo `edge-tts`.** Este é um uso não oficial do serviço de leitura em voz alta do Microsoft Edge. Ele manda o seu texto para esse serviço, e pode parar a qualquer momento.

## O que ele não faz

- Ele não posta nada. Você mesmo sobe o arquivo.
- Ele não promete que as pessoas vão assistir. As checagens leem tamanhos, tempos e mudanças na imagem. Elas não leem sentido.
- Ele não ouve. O Claude coloca o som e a voz por números, então você escuta antes de postar.
- Ele não filma e não cria pessoas realistas. Cada quadro é um desenho em código.
- Ele não foi testado no macOS nem no Linux.

## Como funciona

Um vídeo aqui é uma página web com uma função: você dá um tempo e ela desenha o quadro daquele tempo. O mesmo tempo dá a mesma imagem, fora pequenas diferenças da placa de vídeo nas bordas das formas, então um script consegue testar o filme antes de renderizar. No filme de demonstração, as trocas de cena e os impactos caem em uma grade de 155 batidas por minuto. Só o primeiro segundo conta em quadros.

O `hook-check` reprova um filme quando o quadro 0 não tem palavras, quando nenhum número está na tela até 1,5 segundo, ou quando o filme passa de 20 segundos. Ele reprova um filme que não declara nenhuma mudança forte nos primeiros 5 segundos, ou que declara uma enquanto a imagem fica parada. Ele reprova um filme com um nome proibido, também quando o nome aparece palavra por palavra, e um filme com números quando a seção `## Numbers` do roteiro não tem nenhum número. A chamada precisa estar na tela nos últimos 2,5 segundos.

A checagem dos nomes lê o texto que o código desenha. Ela não lê um nome dentro de uma imagem, e os seus nomes precisam estar no `kit/config.json`.

O kit tem os próprios testes: `python -m unittest discover -s tests` para o script de ritmo, `node kit/moves.test.mjs` para os movimentos e, no Git Bash depois de `source kit/env.sh`, `node --test tests/*.test.mjs` para o `hook-check` e as configurações. O último precisa de um primeiro vídeo, porque usa a pasta de trabalho que o `kit/new-reel.sh` cria.

O que deu errado em vídeos anteriores, e a correção, está em [docs/lessons.md](docs/lessons.md) (em inglês).

## Créditos e licença

MIT. Veja [LICENSE](LICENSE). A lista completa está em [THIRD_PARTY.md](THIRD_PARTY.md).

- [Take One](https://github.com/talsiach/take-one), de Tal Siach: este kit é construído sobre o motor Take One. O script de instalação baixa o motor em um commit fixo. O `kit/export.mjs` é o exportador dele com uma mudança. MIT. O nome e o logo do Take One não fazem parte dessa licença.
- [anidoodle](https://github.com/alexgreensh/anidoodle), de Alex Greenshpun: a origem do código de música e som do motor, Apache-2.0
- [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft): as ideias de tempo de quatro movimentos em `kit/moves.js`, Apache-2.0

O nome Ohna, a marca e a arte da capa não fazem parte da licença MIT.

Feito por [Leo Göbel](https://github.com/gobels2) com Claude Code · [ohna.net](https://ohna.net)
