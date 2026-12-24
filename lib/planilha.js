export const LIMITE_LINHAS_CSV = 1000

const CABECALHO_CSV = [
    'Produto',
    'Categoria',
    'Marca',
    'Tamanho',
    'Cor',
    'Gênero',
    'Tecido',
    'Preço de Custo',
    'Preço de Venda',
    'Quantidade',
    'No Catálogo',
    'Descrição'
]

function escaparCelula(valor) {
    if (valor === null || valor === undefined) return ''
    // mantém cada variante em uma única linha visual trocando quebras de linha por espaço
    const texto = String(valor).replace(/\r?\n+/g, ' ').trim()
    if (texto.includes(',') || texto.includes(';') || texto.includes('"')) {
        return `"${texto.replace(/"/g, '""')}"`
    }
    return texto
}

function formatarDecimalCsv(numero) {
    if (numero === null || numero === undefined || Number.isNaN(Number(numero))) return ''
    return Number(numero).toFixed(2)
}

// gera CSV padrão RFC-4180 separado por vírgula (com UTF-8 BOM para acentos),
// abrindo cada atributo em sua própria coluna no Numbers, Google Sheets, Excel e QuickLook
export function gerarCsvProdutos(produtos) {
    const linhas = [CABECALHO_CSV.map(escaparCelula).join(',')]

    for (const produto of produtos) {
        const nome = produto.nome ?? ''
        const categoria = produto.categoria ?? ''
        const marca = produto.marca ?? ''
        const noCatalogo = produto.noCatalogo === false ? 'Não' : 'Sim'
        const descricao = produto.descricao ?? ''

        if (!produto.variantes || produto.variantes.length === 0) {
            linhas.push(
                [nome, categoria, marca, '', '', '', '', '0.00', '', '0', noCatalogo, descricao]
                    .map(escaparCelula)
                    .join(',')
            )
            continue
        }

        for (const v of produto.variantes) {
            linhas.push(
                [
                    nome,
                    categoria,
                    marca,
                    v.tamanho ?? '',
                    v.cor ?? '',
                    v.genero ?? '',
                    v.tecido ?? '',
                    formatarDecimalCsv(v.precoCusto),
                    v.precoVenda != null ? formatarDecimalCsv(v.precoVenda) : '',
                    v.quantidade ?? 0,
                    noCatalogo,
                    descricao
                ]
                    .map(escaparCelula)
                    .join(',')
            )
        }
    }

    return `\uFEFF${linhas.join('\r\n')}\r\n`
}

export function gerarCsvModelo() {
    const exemplos = [
        {
            nome: 'Camiseta Básica',
            categoria: 'Camisetas',
            marca: 'Marca Exemplo',
            descricao: 'Algodão penteado macio',
            noCatalogo: true,
            variantes: [
                { tamanho: 'P', cor: 'Preto', genero: 'Unissex', tecido: 'Algodão', precoCusto: 35, precoVenda: 79.9, quantidade: 10 },
                { tamanho: 'M', cor: 'Branco', genero: 'Unissex', tecido: 'Algodão', precoCusto: 35, precoVenda: 79.9, quantidade: 15 }
            ]
        },
        {
            nome: 'Calça Jeans Reta',
            categoria: 'Calças',
            marca: 'Marca Exemplo',
            descricao: 'Lavagem escura tradicional',
            noCatalogo: true,
            variantes: [
                { tamanho: '40', cor: 'Azul Escuro', genero: 'Feminino', tecido: 'Jeans', precoCusto: 68.5, precoVenda: 149.9, quantidade: 8 }
            ]
        }
    ]

    return gerarCsvProdutos(exemplos)
}

function normalizarChaveColuna(texto) {
    return String(texto ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
}

const MAPA_COLUNAS = {
    nome: 'nome',
    produto: 'nome',
    nomedoproduto: 'nome',
    categoria: 'categoria',
    marca: 'marca',
    descricao: 'descricao',
    nocatalogo: 'noCatalogo',
    mostrarnocatalogo: 'noCatalogo',
    catalogo: 'noCatalogo',
    tamanho: 'tamanho',
    cor: 'cor',
    genero: 'genero',
    tecido: 'tecido',
    precocusto: 'precoCusto',
    precodecusto: 'precoCusto',
    custo: 'precoCusto',
    precovenda: 'precoVenda',
    precodevenda: 'precoVenda',
    preco: 'precoVenda',
    quantidade: 'quantidade',
    qtd: 'quantidade',
    estoque: 'quantidade'
}

function detectarSeparador(primeiraLinha) {
    let dentroAspas = false
    const contagem = { ',': 0, ';': 0, '\t': 0 }

    for (let i = 0; i < primeiraLinha.length; i++) {
        const ch = primeiraLinha[i]
        if (ch === '"') {
            dentroAspas = !dentroAspas
        } else if (!dentroAspas && contagem[ch] !== undefined) {
            contagem[ch]++
        }
    }

    if (contagem[';'] > contagem[','] && contagem[';'] >= contagem['\t']) return ';'
    if (contagem['\t'] > contagem[','] && contagem['\t'] > contagem[';']) return '\t'
    return ','
}

// parser RFC-4180 que suporta campos entre aspas com quebras de linha e separadores internos
function dividirLinhasCsv(conteudo, separador) {
    const linhas = []
    let linhaAtual = []
    let campo = ''
    let dentroAspas = false

    for (let i = 0; i < conteudo.length; i++) {
        const ch = conteudo[i]

        if (dentroAspas) {
            if (ch === '"') {
                if (conteudo[i + 1] === '"') {
                    campo += '"'
                    i++
                } else {
                    dentroAspas = false
                }
            } else {
                campo += ch
            }
            continue
        }

        if (ch === '"') {
            dentroAspas = true
        } else if (ch === separador) {
            linhaAtual.push(campo)
            campo = ''
        } else if (ch === '\r') {
            if (conteudo[i + 1] === '\n') i++
            linhaAtual.push(campo)
            linhas.push(linhaAtual)
            linhaAtual = []
            campo = ''
        } else if (ch === '\n') {
            linhaAtual.push(campo)
            linhas.push(linhaAtual)
            linhaAtual = []
            campo = ''
        } else {
            campo += ch
        }
    }

    if (campo.length > 0 || linhaAtual.length > 0) {
        linhaAtual.push(campo)
        linhas.push(linhaAtual)
    }

    return linhas
}

// aceita "79.90", "79,90", "R$ 79,90", "1.250,50" e "1,250.50"
function converterMoeda(valorBruto) {
    const limpo = String(valorBruto ?? '')
        .replace(/R\$/gi, '')
        .trim()

    if (!limpo) return null

    let normalizado = limpo
    const posVirgula = limpo.lastIndexOf(',')
    const posPonto = limpo.lastIndexOf('.')

    if (posVirgula !== -1 && posPonto !== -1) {
        if (posVirgula > posPonto) {
            normalizado = limpo.replace(/\./g, '').replace(',', '.')
        } else {
            normalizado = limpo.replace(/,/g, '')
        }
    } else if (posVirgula !== -1) {
        normalizado = limpo.replace(',', '.')
    }

    if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return Number.NaN
    return Number(normalizado)
}

function converterBooleanoCatalogo(valorBruto) {
    const texto = normalizarChaveColuna(valorBruto)
    if (!texto) return true
    if (['sim', 's', 'true', '1', 'ativo'].includes(texto)) return true
    if (['nao', 'n', 'false', '0', 'inativo', 'oculto'].includes(texto)) return false
    return null
}

export function lerCsvProdutos(textoBruto) {
    const semBom = String(textoBruto ?? '').replace(/^\uFEFF/, '')
    const primeiraQuebra = semBom.search(/\r?\n/)
    const primeiraLinha = primeiraQuebra === -1 ? semBom : semBom.slice(0, primeiraQuebra)

    if (!primeiraLinha.trim()) {
        return { itens: [], erros: ['O arquivo está vazio.'] }
    }

    const separador = detectarSeparador(primeiraLinha)
    const matriz = dividirLinhasCsv(semBom, separador)

    if (matriz.length < 2) {
        return { itens: [], erros: ['A planilha não possui linhas de produtos abaixo do cabeçalho.'] }
    }

    const cabecalhoBruto = matriz[0]
    const indices = {}
    cabecalhoBruto.forEach((col, idx) => {
        const chave = MAPA_COLUNAS[normalizarChaveColuna(col)]
        if (chave && indices[chave] === undefined) {
            indices[chave] = idx
        }
    })

    const rotulosObrigatorios = [
        ['nome', 'Produto'],
        ['categoria', 'Categoria'],
        ['precoCusto', 'Preço de Custo'],
        ['quantidade', 'Quantidade']
    ]
    const faltando = rotulosObrigatorios
        .filter(([chave]) => indices[chave] === undefined)
        .map(([, rotulo]) => rotulo)

    if (faltando.length > 0) {
        return {
            itens: [],
            erros: [`Colunas obrigatórias ausentes no cabeçalho: ${faltando.join(', ')}.`]
        }
    }

    const itens = []
    const erros = []

    for (let i = 1; i < matriz.length; i++) {
        const linha = matriz[i]
        const numeroLinha = i + 1

        // ignora linhas totalmente em branco
        if (linha.every(cel => !String(cel ?? '').trim())) continue

        if (itens.length >= LIMITE_LINHAS_CSV) {
            return {
                itens: [],
                erros: [`A planilha excede o limite de ${LIMITE_LINHAS_CSV} linhas por importação.`]
            }
        }

        const pegar = (campo) => {
            const idx = indices[campo]
            return idx !== undefined ? String(linha[idx] ?? '').trim() : ''
        }

        const nome = pegar('nome')
        const categoria = pegar('categoria')
        const marca = pegar('marca') || null
        const descricao = pegar('descricao')
        const noCatalogoBruto = pegar('noCatalogo')
        const tamanho = pegar('tamanho') || null
        const cor = pegar('cor') || null
        const genero = pegar('genero') || null
        const tecido = pegar('tecido') || null
        const precoCustoBruto = pegar('precoCusto')
        const precoVendaBruto = pegar('precoVenda')
        const quantidadeBruta = pegar('quantidade')

        if (!nome) {
            erros.push(`Linha ${numeroLinha}: o campo "Produto" é obrigatório.`)
        }
        if (!categoria) {
            erros.push(`Linha ${numeroLinha}: o campo "Categoria" é obrigatório.`)
        }

        const precoCusto = converterMoeda(precoCustoBruto)
        if (precoCusto === null || Number.isNaN(precoCusto) || precoCusto < 0) {
            erros.push(`Linha ${numeroLinha}: "Preço de Custo" inválido ("${precoCustoBruto}").`)
        }

        let precoVenda = null
        if (precoVendaBruto !== '') {
            precoVenda = converterMoeda(precoVendaBruto)
            if (precoVenda === null || Number.isNaN(precoVenda) || precoVenda < 0) {
                erros.push(`Linha ${numeroLinha}: "Preço de Venda" inválido ("${precoVendaBruto}").`)
            }
        }

        const qtdNumero = quantidadeBruta === '' ? Number.NaN : Number(quantidadeBruta)
        if (!Number.isInteger(qtdNumero) || qtdNumero < 0) {
            erros.push(`Linha ${numeroLinha}: "Quantidade" deve ser um número inteiro maior ou igual a zero ("${quantidadeBruta}").`)
        }

        const noCatalogo = converterBooleanoCatalogo(noCatalogoBruto)
        if (noCatalogo === null) {
            erros.push(`Linha ${numeroLinha}: "No Catálogo" deve ser "Sim" ou "Não" ("${noCatalogoBruto}").`)
        }

        itens.push({
            nome,
            categoria,
            marca,
            descricao: indices.descricao !== undefined ? (descricao || null) : undefined,
            noCatalogo: indices.noCatalogo !== undefined && noCatalogoBruto !== '' ? noCatalogo : undefined,
            variante: {
                tamanho,
                cor,
                genero,
                tecido,
                precoCusto: precoCusto ?? 0,
                precoVenda,
                quantidade: Number.isInteger(qtdNumero) ? qtdNumero : 0
            }
        })
    }

    if (itens.length === 0 && erros.length === 0) {
        erros.push('Nenhuma linha válida encontrada na planilha.')
    }

    return { itens, erros }
}
