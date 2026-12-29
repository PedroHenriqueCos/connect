import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../services/api';
import { ThemeToggle } from './ThemeToggle';
import logoImg from '../assets/logo.png';
import { Loader2, LogIn, UserPlus, GraduationCap, MailCheck, ArrowLeft, RefreshCw } from 'lucide-react';

export const AuthPage: React.FC = () => {
  const { login, sessaoExpirada, solicitarCodigoCadastro, confirmarCadastro } = useAuth();
  const [modo, setModo] = useState<'login' | 'cadastro'>('login');
  const [etapaVerificacao, setEtapaVerificacao] = useState(false);

  const [erro, setErro] = useState<string | null>(null);
  const [infoSucesso, setInfoSucesso] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [reenviando, setReenviando] = useState(false);

  // Estados dos campos
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [matricula, setMatricula] = useState('');
  const [senha, setSenha] = useState('');
  const [curso, setCurso] = useState('');
  const [codigoOtp, setCodigoOtp] = useState('');

  const handleMudarModo = (novoModo: 'login' | 'cadastro') => {
    setModo(novoModo);
    setEtapaVerificacao(false);
    setCodigoOtp('');
    setErro(null);
    setInfoSucesso(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setInfoSucesso(null);
    setCarregando(true);

    try {
      if (modo === 'login') {
        await login({ email, senha });
      } else if (!etapaVerificacao) {
        const mensagem = await solicitarCodigoCadastro({
          nome,
          email,
          matricula,
          senha,
          curso,
        });
        setInfoSucesso(mensagem);
        setEtapaVerificacao(true);
      } else {
        await confirmarCadastro({
          email,
          codigo: codigoOtp.trim(),
        });
      }
    } catch (err: unknown) {
      setErro(mensagemDeErro(err));
    } finally {
      setCarregando(false);
    }
  };

  const handleReenviarCodigo = async () => {
    if (reenviando) return;
    setErro(null);
    setInfoSucesso(null);
    setReenviando(true);

    try {
      const mensagem = await solicitarCodigoCadastro({
        nome,
        email,
        matricula,
        senha,
        curso,
      });
      setInfoSucesso(mensagem);
    } catch (err: unknown) {
      setErro(mensagemDeErro(err));
    } finally {
      setReenviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#121212] text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors duration-200">
      {/* Barra Superior Minimalista */}
      <header className="w-full max-w-6xl mx-auto px-6 pt-6 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-uerj-blue dark:text-yellow-400 bg-blue-50 dark:bg-yellow-400/10 px-3.5 py-1.5 rounded-full border border-blue-100 dark:border-yellow-400/20">
          <GraduationCap className="h-4 w-4" />
          <span>Comunidade Acadêmica UERJ</span>
        </div>

        <div className="[&_button]:bg-white [&_button]:text-uerj-blue [&_button]:border-2 [&_button]:border-slate-300 [&_button]:shadow-sm hover:[&_button]:bg-slate-100 hover:[&_button]:border-uerj-blue [&_svg]:text-uerj-blue dark:[&_button]:bg-[#1E1E1E] dark:[&_button]:text-yellow-400 dark:[&_button]:border-zinc-700 dark:hover:[&_button]:bg-zinc-800 dark:[&_svg]:text-yellow-400">
          <ThemeToggle />
        </div>
      </header>

      {/* Conteúdo Central */}
      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-md space-y-6">
          {/* Identidade Visual / Logo com Destaque */}
          <div className="flex flex-col items-center text-center">
            <div className="h-36 sm:h-40 flex items-center justify-center overflow-visible">
              <img
                src={logoImg}
                alt="Connect UERJ"
                className="h-60 sm:h-64 w-auto object-contain select-none pointer-events-none drop-shadow-sm"
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 max-w-sm mt-2 leading-relaxed">
              Acesse com sua conta institucional ou cadastre-se para participar dos fóruns, avisos e materiais da UERJ Zona Oeste.
            </p>
          </div>

          {/* Card de Autenticação */}
          <div className="rounded-3xl bg-white dark:bg-[#1E1E1E] p-6 sm:p-8 shadow-xl border border-slate-100 dark:border-[#2F2F2F] transition-colors">
            {/* Abas Alternadoras */}
            <div className="flex border-b border-slate-200 dark:border-zinc-700 mb-6">
              <button
                type="button"
                className={`flex-1 pb-3 text-center text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  modo === 'login'
                    ? 'border-b-2 border-uerj-blue text-uerj-blue dark:border-yellow-400 dark:text-yellow-400'
                    : 'text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                }`}
                onClick={() => handleMudarModo('login')}
              >
                <LogIn className="h-4 w-4" />
                <span>Entrar</span>
              </button>
              <button
                type="button"
                className={`flex-1 pb-3 text-center text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  modo === 'cadastro'
                    ? 'border-b-2 border-uerj-blue text-uerj-blue dark:border-yellow-400 dark:text-yellow-400'
                    : 'text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                }`}
                onClick={() => handleMudarModo('cadastro')}
              >
                <UserPlus className="h-4 w-4" />
                <span>Cadastrar</span>
              </button>
            </div>

            {/* Aviso de sessão encerrada */}
            {sessaoExpirada && !erro && !infoSucesso && (
              <div
                role="status"
                className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-3 text-xs text-amber-800 dark:text-amber-300"
              >
                Sua sessão expirou. Entre novamente para continuar.
              </div>
            )}

            {/* Mensagem de Erro */}
            {erro && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-3 text-xs text-rose-700 dark:text-rose-300">
                {erro}
              </div>
            )}

            {/* Mensagem Informativa / Sucesso */}
            {infoSucesso && (
              <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                {infoSucesso}
              </div>
            )}

            {/* Formulário */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {modo === 'cadastro' && etapaVerificacao ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-blue-50/70 dark:bg-yellow-400/10 border border-blue-100 dark:border-yellow-400/20">
                    <div className="p-2 rounded-xl bg-uerj-blue text-white dark:bg-yellow-400 dark:text-zinc-950 shrink-0">
                      <MailCheck className="h-5 w-5" />
                    </div>
                    <div className="text-xs leading-relaxed">
                      <p className="font-bold text-slate-900 dark:text-zinc-100">
                        Verifique sua caixa de entrada
                      </p>
                      <p className="text-slate-600 dark:text-zinc-300">
                        Enviamos um código de 6 dígitos para <strong className="break-all">{email.trim().toLowerCase()}</strong>.
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                        Não encontrou? Confira também a pasta de <strong>Spam</strong> ou <strong>Lixo Eletrônico</strong>.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                      Código de Verificação (6 dígitos)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      autoFocus
                      value={codigoOtp}
                      onChange={(e) => setCodigoOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full text-center tracking-[0.5em] font-extrabold text-lg rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-3 text-slate-900 dark:text-zinc-100 placeholder:text-slate-300 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEtapaVerificacao(false);
                        setCodigoOtp('');
                        setErro(null);
                        setInfoSucesso(null);
                      }}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-semibold cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Corrigir dados</span>
                    </button>

                    <button
                      type="button"
                      disabled={reenviando}
                      onClick={handleReenviarCodigo}
                      className="inline-flex items-center gap-1 text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${reenviando ? 'animate-spin' : ''}`} />
                      <span>{reenviando ? 'Reenviando...' : 'Reenviar código'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {modo === 'cadastro' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                          Nome Completo
                        </label>
                        <input
                          type="text"
                          required
                          value={nome}
                          onChange={(e) => setNome(e.target.value)}
                          placeholder="Ex: Pedro Henrique"
                          className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                            Matrícula
                          </label>
                          <input
                            type="text"
                            required
                            value={matricula}
                            onChange={(e) => setMatricula(e.target.value)}
                            placeholder="Ex: 2022100000"
                            className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                            Curso
                          </label>
                          <input
                            type="text"
                            required
                            value={curso}
                            onChange={(e) => setCurso(e.target.value)}
                            placeholder="Ex: Análise e Desenv. de Sistemas"
                            className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                      E-mail Institucional ou Pessoal
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aluno@uerj.br"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                      Senha
                    </label>
                    <input
                      type="password"
                      required
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={carregando || (modo === 'cadastro' && etapaVerificacao && codigoOtp.length !== 6)}
                className="w-full mt-2 rounded-xl bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 dark:text-zinc-950 py-3 font-bold text-xs text-white disabled:opacity-50 transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-2"
              >
                {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {carregando
                    ? 'Processando...'
                    : modo === 'login'
                    ? 'Acessar Plataforma'
                    : etapaVerificacao
                    ? 'Confirmar Código e Entrar'
                    : 'Enviar Código de Verificação'}
                </span>
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Rodapé Discreto */}
      <footer className="py-4 text-center text-[11px] text-slate-400 dark:text-zinc-600">
        Connect UERJ
      </footer>
    </div>
  );
};