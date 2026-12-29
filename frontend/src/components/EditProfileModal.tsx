import { useState, useEffect, useRef } from 'react';
import { X, Save, Loader2, User, BookOpen, MapPin, AlignLeft, Camera, ImagePlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getImagemUrl, mensagemDeErro } from '../services/api';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CURSOS_UERJ = [
  'Ciência da Computação',
  'Engenharia de Produção',
  'Administração',
  'Direito',
  'Ciências Biológicas',
  'Pedagogia',
  'Outro Curso'
];

const CAMPI_UERJ = [
  'Zona Oeste (Campo Grande)',
  'Maracanã',
  'Duque de Caxias (FEBF)',
  'São Gonçalo (FFP)',
  'Nova Friburgo (IPRJ)',
  'Resende (FAT)',
  'Petrópolis',
  'Teresópolis',
  'Outro Campus'
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { usuario, atualizarDadosUsuario } = useAuth();

  const [nome, setNome] = useState('');
  const [cursoSelecionado, setCursoSelecionado] = useState('Ciência da Computação');
  const [cursoPersonalizado, setCursoPersonalizado] = useState('');
  const [campusSelecionado, setCampusSelecionado] = useState('Zona Oeste (Campo Grande)');
  const [campusPersonalizado, setCampusPersonalizado] = useState('');
  const [bio, setBio] = useState('');

  const [fotoArquivo, setFotoArquivo] = useState<File | null>(null);
  const [bannerArquivo, setBannerArquivo] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | undefined>(undefined);
  const [bannerPreview, setBannerPreview] = useState<string | undefined>(undefined);

  const fotoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && usuario) {
      setNome(usuario.nome || '');
      setBio(usuario.bio || '');
      setErro(null);

      setFotoArquivo(null);
      setBannerArquivo(null);
      setFotoPreview(getImagemUrl(usuario.fotoUrl));
      setBannerPreview(getImagemUrl(usuario.bannerUrl));

      // Verifica se o curso atual está na lista predefinida
      const cursoAtual = usuario.curso || 'Ciência da Computação';
      if (CURSOS_UERJ.includes(cursoAtual) && cursoAtual !== 'Outro Curso') {
        setCursoSelecionado(cursoAtual);
        setCursoPersonalizado('');
      } else {
        setCursoSelecionado('Outro Curso');
        setCursoPersonalizado(cursoAtual === 'Outro Curso' ? '' : cursoAtual);
      }

      // Verifica se o campus atual está na lista predefinida
      const campusAtual = usuario.campus || 'Zona Oeste (Campo Grande)';
      if (CAMPI_UERJ.includes(campusAtual) && campusAtual !== 'Outro Campus') {
        setCampusSelecionado(campusAtual);
        setCampusPersonalizado('');
      } else {
        setCampusSelecionado('Outro Campus');
        setCampusPersonalizado(campusAtual === 'Outro Campus' ? '' : campusAtual);
      }
    }
  }, [isOpen, usuario]);

  // Limpa URLs temporárias criadas com URL.createObjectURL
  useEffect(() => {
    return () => {
      if (fotoPreview?.startsWith('blob:')) URL.revokeObjectURL(fotoPreview);
      if (bannerPreview?.startsWith('blob:')) URL.revokeObjectURL(bannerPreview);
    };
  }, [fotoPreview, bannerPreview]);

  if (!isOpen || !usuario) return null;

  const handleSelecionarImagem = (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: 'foto' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!TIPOS_IMAGEM.includes(file.type)) {
      setErro('Por favor, selecione um arquivo de imagem válido (JPG, PNG, WebP ou GIF).');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setErro('A imagem deve ter no máximo 5 MB.');
      return;
    }

    setErro(null);
    const objectUrl = URL.createObjectURL(file);

    if (tipo === 'foto') {
      if (fotoPreview?.startsWith('blob:')) URL.revokeObjectURL(fotoPreview);
      setFotoArquivo(file);
      setFotoPreview(objectUrl);
    } else {
      if (bannerPreview?.startsWith('blob:')) URL.revokeObjectURL(bannerPreview);
      setBannerArquivo(file);
      setBannerPreview(objectUrl);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cursoFinal =
      cursoSelecionado === 'Outro Curso' ? cursoPersonalizado.trim() : cursoSelecionado;
    const campusFinal =
      campusSelecionado === 'Outro Campus' ? campusPersonalizado.trim() : campusSelecionado;

    if (!nome.trim()) {
      setErro('O nome não pode ficar vazio.');
      return;
    }

    if (cursoSelecionado === 'Outro Curso' && !cursoFinal) {
      setErro('Por favor, digite o nome do seu curso.');
      return;
    }

    if (campusSelecionado === 'Outro Campus' && !campusFinal) {
      setErro('Por favor, informe o seu campus.');
      return;
    }

    try {
      setLoading(true);
      setErro(null);

      let usuarioAtualizado = await api.atualizarPerfil(usuario.id, {
        nome: nome.trim(),
        curso: cursoFinal,
        campus: campusFinal,
        bio: bio.trim(),
      });

      if (fotoArquivo || bannerArquivo) {
        usuarioAtualizado = await api.atualizarImagensPerfil(
          usuario.id,
          fotoArquivo,
          bannerArquivo
        );
      }

      atualizarDadosUsuario({
        ...usuarioAtualizado,
        campus: usuarioAtualizado.campus ?? campusFinal,
        bio: usuarioAtualizado.bio ?? bio.trim(),
      });

      onClose();
    } catch (err) {
      console.error(err);
      setErro(mensagemDeErro(err));
    } finally {
      setLoading(false);
    }
  };

  const inicialUsuario = (nome || usuario.nome || 'U').charAt(0).toUpperCase();

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center max-lg:items-center-safe justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1E1E1E] w-full max-w-md rounded-3xl shadow-2xl border border-slate-100 dark:border-[#2F2F2F] overflow-hidden my-8 transition-colors">
        
        {/* Topo do Modal */}
        <div className="bg-uerj-blue dark:bg-[#18181b] p-6 text-white flex items-center justify-between border-b border-transparent dark:border-[#27272a]">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-uerj-yellow" />
            <h2 className="text-base font-bold">Editar Perfil • Connect UERJ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {erro && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs p-3 rounded-xl">
              {erro}
            </div>
          )}

          {/* Pré-visualização e Upload de Banner e Foto de Perfil */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-2">
              Foto de Perfil e Banner:
            </label>

            <div className="relative rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden bg-slate-100 dark:bg-[#242424]">
              {/* Área do Banner */}
              <div
                onClick={() => bannerInputRef.current?.click()}
                className="relative h-28 w-full bg-gradient-to-r from-uerj-blue to-blue-800 dark:from-zinc-800 dark:to-zinc-900 cursor-pointer group overflow-hidden"
              >
                {bannerPreview && (
                  <img
                    src={bannerPreview}
                    alt="Prévia do banner"
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-black/35 group-hover:bg-black/50 transition-colors flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/60 text-white text-[11px] font-semibold backdrop-blur-sm border border-white/15">
                    <ImagePlus className="h-3.5 w-3.5 text-uerj-yellow" />
                    Alterar Banner
                  </span>
                </div>
              </div>

              {/* Área da Foto de Perfil (Avatar) */}
              <div className="px-4 pb-3 pt-1 flex items-end justify-between">
                <div
                  onClick={() => fotoInputRef.current?.click()}
                  className="relative -mt-10 h-16 w-16 rounded-2xl border-4 border-white dark:border-[#242424] bg-uerj-blue dark:bg-zinc-800 shadow-md cursor-pointer group overflow-hidden flex items-center justify-center"
                >
                  {fotoPreview ? (
                    <img
                      src={fotoPreview}
                      alt="Prévia da foto de perfil"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-extrabold text-white dark:text-yellow-400">
                      {inicialUsuario}
                    </span>
                  )}

                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Camera className="h-4 w-4 text-white" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fotoInputRef.current?.click()}
                  className="text-[11px] font-semibold text-uerj-blue dark:text-yellow-400 hover:underline cursor-pointer"
                >
                  Alterar foto de perfil
                </button>
              </div>
            </div>

            <input
              ref={fotoInputRef}
              type="file"
              accept={TIPOS_IMAGEM.join(',')}
              onChange={(e) => handleSelecionarImagem(e, 'foto')}
              className="hidden"
            />
            <input
              ref={bannerInputRef}
              type="file"
              accept={TIPOS_IMAGEM.join(',')}
              onChange={(e) => handleSelecionarImagem(e, 'banner')}
              className="hidden"
            />
          </div>

          {/* Nome */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Nome Completo:
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
              required
            />
          </div>

          {/* Curso */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5 text-uerj-blue dark:text-yellow-400" /> Curso:
            </label>
            <select
              value={cursoSelecionado}
              onChange={(e) => setCursoSelecionado(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 cursor-pointer transition-all"
            >
              {CURSOS_UERJ.map((c) => (
                <option key={c} value={c} className="bg-white dark:bg-[#242424] text-slate-900 dark:text-zinc-100">
                  {c}
                </option>
              ))}
            </select>

            {cursoSelecionado === 'Outro Curso' && (
              <input
                type="text"
                value={cursoPersonalizado}
                onChange={(e) => setCursoPersonalizado(e.target.value)}
                placeholder="Digite o nome do seu curso..."
                className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
              />
            )}
          </div>

          {/* Campus */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-uerj-blue dark:text-yellow-400" /> Campus:
            </label>
            <select
              value={campusSelecionado}
              onChange={(e) => setCampusSelecionado(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 cursor-pointer transition-all"
            >
              {CAMPI_UERJ.map((camp) => (
                <option key={camp} value={camp} className="bg-white dark:bg-[#242424] text-slate-900 dark:text-zinc-100">
                  {camp}
                </option>
              ))}
            </select>

            {campusSelecionado === 'Outro Campus' && (
              <input
                type="text"
                value={campusPersonalizado}
                onChange={(e) => setCampusPersonalizado(e.target.value)}
                placeholder="Digite o nome do campus..."
                className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
              />
            )}
          </div>

          {/* Bio estilo Instagram */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1">
                <AlignLeft className="h-3.5 w-3.5 text-uerj-blue dark:text-yellow-400" /> Bio:
              </label>
              <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                {bio.length}/150
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={150}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={"Escreva uma bio sobre você...\nEx: ✨ Ciência da Computação • 4º período\n💻 Dev Backend | ☕ Café"}
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 resize-none leading-relaxed transition-all"
            />
          </div>

          {/* Botões */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-[#2F2F2F]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 dark:text-zinc-950 text-white transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Salvar Alterações</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}