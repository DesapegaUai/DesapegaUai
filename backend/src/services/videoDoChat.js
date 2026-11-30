// Vídeo do chat sem os dados do aparelho. O celular grava dentro do arquivo o lugar onde o vídeo foi feito
// (GPS), a data, a marca e o modelo do aparelho. A foto e o áudio já saíam sem isso (o WebP e o M4A são
// gerados aqui); o vídeo era guardado como chegava, e quem recebia conseguia ler onde ele foi gravado.
// O ffmpeg copia a imagem e o som para um arquivo novo, sem converter (é rápido e não perde qualidade) e sem
// esses dados. A posição do vídeo (em pé ou deitado) continua a mesma.
import { rename, rm, stat } from 'node:fs/promises'
import caminhoDoFfmpeg from 'ffmpeg-static'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { naVezDoFfmpeg, rodarFfmpeg } from './moderacaoDeImagem.js'

const FORMATO_DE_SAIDA = { mp4: 'mp4', mov: 'mov', webm: 'webm' }

/** Troca o arquivo pelo mesmo vídeo sem os dados do aparelho. caminho: o vídeo já gravado em disco. */
export async function tirarDadosDoVideo(caminho, extensao) {
  const formato = FORMATO_DE_SAIDA[extensao]
  if (!formato) throw erroHttp(400, 'Envie um vídeo MP4, MOV ou WebM.')
  const limpo = `${caminho}.limpo`
  try {
    await naVezDoFfmpeg(() => rodarFfmpeg([
      '-hide_banner', '-nostdin', '-loglevel', 'error',
      // só lê o arquivo do vídeo: nada de abrir outros arquivos ou endereços citados dentro dele
      '-protocol_whitelist', 'file,pipe',
      '-i', caminho,
      // só a imagem e o som, sem converter; faixas de dados (o GPS de algumas câmeras) ficam de fora
      '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy',
      '-map_metadata', '-1', '-map_metadata:s:v', '-1', '-map_metadata:s:a', '-1', '-map_chapters', '-1',
      '-fflags', '+bitexact',
      // MP4 e MOV: o índice vai para o começo do arquivo, e o vídeo começa a tocar antes de baixar inteiro
      ...(formato === 'webm' ? [] : ['-movflags', '+faststart']),
      '-f', formato, '-y', limpo,
    ]))
    if ((await stat(limpo)).size === 0) throw new Error('o arquivo saiu vazio')
    await rename(limpo, caminho)
  } catch (erro) {
    await rm(limpo, { force: true }).catch(() => {})
    if (!caminhoDoFfmpeg || erro.code === 'ENOENT' || erro.code === 'EACCES') {
      registrar('chat.ffmpeg_ausente', { erro: erro.message })
      throw erroHttp(503, 'O envio de vídeo está indisponível no momento. Tente mais tarde.')
    }
    // o vídeo não é guardado com os dados do aparelho: se não deu para tirar, ele não entra
    registrar('chat.video_nao_preparado', { extensao, erro: erro.message })
    throw erroHttp(400, 'Não foi possível preparar o vídeo. Envie um vídeo MP4, MOV ou WebM.')
  }
}
