import React, { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { User, Lock, ArrowRight, Spinner, ShieldCheck, Shield } from '@phosphor-icons/react';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusField, setFocusField] = useState<string | null>(null);
  const { login, register, superadminLogin, error } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSuperadmin) {
        await superadminLogin(password);
      } else if (isRegister) {
        await register(username, password);
      } else {
        await login(username, password);
      }
    } catch {
      // error handled in store
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center h-screen w-screen bg-app-bg">
      <div className="w-full max-w-[360px] px-10 py-12">
        {/* Logo */}
        <div className="text-center mb-10">
          {isSuperadmin ? (
            <div className="w-12 h-12 bg-app-amber rounded-sm flex items-center justify-center mx-auto mb-5">
              <Shield size={24} weight="fill" className="text-white" />
            </div>
          ) : (
            <div className="mx-auto mb-4 flex justify-center">
              <img
                src="/icone_logo.png"
                alt="Kaixa"
                className="h-12 w-auto"
                onError={(e) => { e.currentTarget.src = '/logo.png'; }}
              />
            </div>
          )}
          <h1 className="text-xl font-bold text-app-ink-text mb-2">
            Kaixa
          </h1>
          <p className="text-sm text-app-ink-500">
            {isSuperadmin ? 'Painel de administrador' : isRegister ? 'Registro de beta tester' : 'Acesse sua conta'}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {!isSuperadmin && (
            <div className="mb-3">
              <label className="block text-[11px] font-bold text-app-ink-500 mb-2 uppercase tracking-wider">
                Usuário
              </label>
              <div className="relative">
                <User 
                  size={16} 
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                    focusField === 'username' ? 'text-app-accent' : 'text-app-ink-500'
                  }`}
                />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="nome de usuário"
                  required
                  minLength={3}
                  className={`w-full pl-10 pr-4 py-3 text-sm bg-app-bg border transition-all outline-none ${
                    focusField === 'username' 
                      ? 'border-app-accent border-b-2 bg-app-panel' 
                      : 'border-app-line'
                  } text-app-ink-text placeholder-app-ink-500 rounded-xl`}
                  onFocus={() => setFocusField('username')}
                  onBlur={() => setFocusField(null)}
                />
              </div>
            </div>
          )}

          <div className="mb-7">
            <label className="block text-[11px] font-bold text-app-ink-500 mb-2 uppercase tracking-wider">
              {isSuperadmin ? 'Senha admin' : 'Senha'}
            </label>
            <div className="relative">
              <Lock 
                size={16} 
                className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                  focusField === 'password'
                    ? (isSuperadmin ? 'text-app-amber' : 'text-app-accent')
                    : 'text-app-ink-500'
                }`}
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSuperadmin ? 'senha do administrador' : 'mínimo 6 caracteres'}
                required
                minLength={isSuperadmin ? 1 : 6}
                className={`w-full pl-10 pr-4 py-3 text-sm bg-app-bg border transition-all outline-none ${
                  focusField === 'password'
                    ? (isSuperadmin ? 'border-app-amber border-b-2 bg-app-panel' : 'border-app-accent border-b-2 bg-app-panel')
                    : 'border-app-line'
                } text-app-ink-text placeholder-app-ink-500 rounded-xl`}
                onFocus={() => setFocusField('password')}
                onBlur={() => setFocusField(null)}
              />
            </div>
          </div>

          {error && (
            <div className="px-4 py-3 mb-5 text-sm text-app-coral bg-app-coral/10 border-l-2 border-app-coral rounded-lg">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading} 
            className={`w-full py-3 text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-glow ${
              isSuperadmin 
                ? 'bg-app-amber text-white hover:opacity-90' 
                : 'bg-app-accent text-app-bg hover:opacity-90'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {loading ? (
              <Spinner size={14} className="animate-spin" />
            ) : (
              <>
                {isSuperadmin ? 'Entrar' : isRegister ? 'Criar conta' : 'Entrar'}
                <ArrowRight size={14} />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-3">
          {!isSuperadmin && (
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="w-full py-2.5 text-xs font-bold border border-app-line rounded-xl text-app-ink-400 hover:bg-app-hover hover:text-app-ink-text transition-all"
            >
              {isRegister ? 'Já tem conta? Entrar' : 'Criar conta de beta tester'}
            </button>
          )}
          <button
            onClick={() => { setIsSuperadmin(!isSuperadmin); setIsRegister(false); }}
            className="w-full py-2.5 text-[11px] font-bold border border-app-line rounded-xl text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-all flex items-center justify-center gap-2"
          >
            <Shield size={12} />
            {isSuperadmin ? 'Voltar ao login normal' : 'Entrar como administrador'}
          </button>
        </div>
      </div>
    </div>
  );
}
