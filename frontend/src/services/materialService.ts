import { extrairMensagemErro } from './api';
import { API_BASE_URL, apiFetch } from './http';

export interface MaterialDisciplina {
  id: number;
  titulo: string;
  url: string | null; // nulo quando a publicação tem só a descrição
  descricao?: string | null;
  codigoDisciplina: string;
  tipo: 'LINK' | 'IMAGEM' | 'DOCUMENTO';
  autorId: number;
  nomeAutor: string;
  dataCriacao: string;
}

export interface CriarMaterialPayload {
  titulo: string;
  url?: string;
  descricao: string;
  codigoDisciplina: string;
  tipo?: 'LINK' | 'IMAGEM' | 'DOCUMENTO';
}

const PREFIXO_ARQUIVOS = `${API_BASE_URL}/uploads/files/`;
const EXTENSOES_VISUALIZADAS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'];

export const materialService = {
  async listarPorDisciplina(codigoDisciplina: string): Promise<MaterialDisciplina[]> {
    const response = await apiFetch(`/materiais?disciplina=${encodeURIComponent(codigoDisciplina)}`);
    if (!response.ok) {
      throw new Error('Falha ao carregar materiais da disciplina.');
    }
    return response.json();
  },

  async criarMaterial(payload: CriarMaterialPayload): Promise<MaterialDisciplina> {
    const response = await apiFetch('/materiais', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(await extrairMensagemErro(response, 'Falha ao publicar material.'));
    }
    return response.json();
  },

  async excluirMaterial(materialId: number): Promise<void> {
    const response = await apiFetch(`/materiais/${materialId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(await extrairMensagemErro(response, 'Falha ao excluir o material.'));
    }
  },

  async fazerUploadArquivo(arquivo: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', arquivo);

    const response = await apiFetch('/uploads', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(await extrairMensagemErro(response, 'Falha ao enviar o arquivo para o servidor.'));
    }

    const data = await response.json();
    return data.url;
  },

  // Indica se o material é um arquivo guardado no nosso servidor, e não um link externo
  ehArquivoEnviado(material: MaterialDisciplina): boolean {
    return material.url?.startsWith(PREFIXO_ARQUIVOS) ?? false;
  },

  // Mostra imagens e PDF em outra aba e baixa os demais formatos
  async abrirArquivo(material: MaterialDisciplina): Promise<void> {
    if (!material.url) return;
    const nome = material.url.slice(PREFIXO_ARQUIVOS.length);
    const extensao = nome.split('.').pop()?.toLowerCase() ?? '';

    // A aba é aberta antes do download; depois dele, o navegador a bloquearia
    const aba = EXTENSOES_VISUALIZADAS.includes(extensao) ? window.open('', '_blank') : null;

    try {
      const response = await apiFetch(`/uploads/files/${encodeURIComponent(nome)}`);
      if (!response.ok) {
        throw new Error(await extrairMensagemErro(response, 'Falha ao abrir o arquivo.'));
      }

      const endereco = URL.createObjectURL(await response.blob());
      if (aba) {
        aba.location.href = endereco;
      } else {
        const link = document.createElement('a');
        link.href = endereco;
        link.download = `${material.titulo}.${extensao}`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
    } catch (err) {
      aba?.close();
      throw err;
    }
  },
};
