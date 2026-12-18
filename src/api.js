// Cliente simulado da API para demonstração estática (sem servidor).
import { requisicaoSimulada, resetarDemo } from './mock.js'

const CHAVE_TOKEN = 'erp_demo_token'
let token = null
try { token = localStorage.getItem(CHAVE_TOKEN) } catch { token = null }

export function definirToken(novo) {
  token = novo
  try { novo ? localStorage.setItem(CHAVE_TOKEN, novo) : localStorage.removeItem(CHAVE_TOKEN) } catch { /* navegador sem storage */ }
}
export const temToken = () => Boolean(token)
export { resetarDemo }

function consulta(params) {
  if (!params) return ''
  const pares = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  const s = new URLSearchParams(pares).toString()
  return s ? `?${s}` : ''
}

export const api = {
  get: (caminho, params) => requisicaoSimulada('GET', caminho + consulta(params)),
  post: (caminho, corpo) => requisicaoSimulada('POST', caminho, corpo ?? {}),
  put: (caminho, corpo) => requisicaoSimulada('PUT', caminho, corpo),
  del: (caminho) => requisicaoSimulada('DELETE', caminho),
  enviarArquivo: async () => {
    throw new Error('Upload e exportação de arquivos estão desativados nesta demonstração estática.')
  },
  baixarArquivo: async () => {
    throw new Error('Upload e exportação de arquivos estão desativados nesta demonstração estática.')
  },
}
