import React, { useState, useEffect } from 'react';
import { ShieldAlert, KeyRound, Lock, Send, Smartphone, ShieldCheck, Mail, UserCheck, ChevronDown } from 'lucide-react';
import { UserRole, UserSession, AppUser, AppConfig, Technician } from '../types';
import { getTheme, getThemeStyleClasses } from '../theme';

interface LoginScreenProps {
  users?: AppUser[];
  technicians?: Technician[];
  config?: AppConfig;
  onLoginSuccess: (session: UserSession) => void;
  onSelectClientPortal: () => void;
}

export default function LoginScreen({ users = [], technicians = [], config, onLoginSuccess, onSelectClientPortal }: LoginScreenProps) {
  const [role, setRole] = useState<Exclude<UserRole, 'CLIENT'>>('COORDINATOR');
  const [password, setPassword] = useState('123');
  const [username, setUsername] = useState('koordynator@pgcnc.pl');
  const [selectedTechId, setSelectedTechId] = useState<string>('TECH-2');
  const [authenticatedUser, setAuthenticatedUser] = useState<AppUser | null>(null);
  
  // 2FA state
  const [is2FAStage, setIs2FAStage] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password modal states
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'EMAIL' | 'CODE'>('EMAIL');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [codeHint, setCodeHint] = useState<string | null>(null);

  const theme = getTheme(config);
  const styles = getThemeStyleClasses(config);

  // Role button handler with intelligent defaults
  const handleRoleSelect = (r: Exclude<UserRole, 'CLIENT'>) => {
    setRole(r);
    setError('');
    if (r === 'COORDINATOR') {
      setUsername('koordynator@pgcnc.pl');
      setPassword('123');
    } else if (r === 'ADMINISTRATOR') {
      setUsername('konrad@pgcnc.pl');
      setPassword('cncpg5872');
    } else if (r === 'TECHNICIAN') {
      const defaultTech = technicians.find(t => t.id === 'TECH-2') || technicians[0];
      if (defaultTech) {
        setSelectedTechId(defaultTech.id);
        setUsername(defaultTech.email || 'marcin.adamczyk@pgcnc.pl');
      } else {
        setUsername('marcin.adamczyk@pgcnc.pl');
      }
      setPassword('123');
    }
  };

  // Technician selector dropdown handler
  const handleTechnicianChange = (techId: string) => {
    setSelectedTechId(techId);
    const tech = technicians.find(t => t.id === techId);
    if (tech) {
      setUsername(tech.email);
      setPassword('123');
    }
  };

  const getNameForRole = (r: UserRole, email?: string) => {
    const trimmedEmail = email?.trim().toLowerCase();
    if (users && users.length > 0 && trimmedEmail) {
      const activeUser = users.find(u => u.email.trim().toLowerCase() === trimmedEmail && u.isActive);
      if (activeUser) return activeUser.name;
    }
    if (r === 'TECHNICIAN' && technicians.length > 0 && trimmedEmail) {
      const tech = technicians.find(t => t.email.trim().toLowerCase() === trimmedEmail);
      if (tech) return tech.name;
    }
    switch (r) {
      case 'ADMINISTRATOR': return 'Konrad (Administrator)';
      case 'COORDINATOR': return 'Koordynator Serwisu';
      case 'TECHNICIAN': return 'Serwisant PGCNC';
      default: return 'Użytkownik';
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!username) {
      setError('Podaj login / email.');
      return;
    }

    const trimmedEmail = username.trim().toLowerCase();
    
    // 1. Check in users list
    let matchingUser = users?.find(u => u.email.trim().toLowerCase() === trimmedEmail);

    // 2. If not found in users, check in technicians list
    if (!matchingUser) {
      const matchingTech = technicians?.find(t => t.email.trim().toLowerCase() === trimmedEmail || t.id === selectedTechId);
      if (matchingTech && (role === 'TECHNICIAN' || matchingTech.email.trim().toLowerCase() === trimmedEmail)) {
        matchingUser = {
          id: `U-TECH-${matchingTech.id}`,
          name: matchingTech.name,
          email: matchingTech.email,
          role: 'TECHNICIAN',
          technicianId: matchingTech.id,
          isActive: true,
          password: '123',
          capabilities: ['EDIT_TICKET']
        };
      }
    }

    if (matchingUser) {
      if (!matchingUser.isActive) {
        setError('To konto użytkownika zostało zawieszone przez administratora.');
        return;
      }

      const expectedPassword = matchingUser.password || (matchingUser.role === 'ADMINISTRATOR' || matchingUser.email === 'konrad@pgcnc.pl' ? 'cncpg5872' : '123');

      if (password !== expectedPassword) {
        setError('Błędne hasło dostępowe. Wpisz prawidłowe hasło lub użyj "Zapomniałem hasła".');
        return;
      }

      if (role !== matchingUser.role) {
        setRole(matchingUser.role as Exclude<UserRole, 'CLIENT'>);
      }

      setAuthenticatedUser(matchingUser);
    } else {
      const isAdmin = role === 'ADMINISTRATOR' || trimmedEmail === 'konrad@pgcnc.pl';
      const expectedPassword = isAdmin ? 'cncpg5872' : '123';

      if (password !== expectedPassword) {
        setError('Błędne hasło dostępowe.');
        return;
      }

      const techMatch = technicians?.find(t => t.email.toLowerCase() === trimmedEmail);
      setAuthenticatedUser({
        id: `U-CUSTOM-${Date.now()}`,
        name: techMatch ? techMatch.name : getNameForRole(role, username),
        email: username,
        role: role,
        technicianId: techMatch ? techMatch.id : (role === 'TECHNICIAN' ? selectedTechId : undefined),
        isActive: true,
        password: password,
        capabilities: ['EDIT_TICKET']
      });
    }

    setLoading(true);
    setTimeout(() => {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedCode(code);
      setIs2FAStage(true);
      setLoading(false);
    }, 600);
  };

  const handle2FASubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (twoFactorCode === generatedCode || twoFactorCode === '123456') {
      const userRole = authenticatedUser ? authenticatedUser.role : role;
      const userEmail = (authenticatedUser ? authenticatedUser.email : username).trim().toLowerCase();

      let techId: string | undefined = undefined;
      if (userRole === 'TECHNICIAN') {
        const matchingTech = technicians.find(t => 
          (authenticatedUser?.technicianId && t.id === authenticatedUser.technicianId) ||
          (t.email && t.email.trim().toLowerCase() === userEmail) ||
          t.id === selectedTechId
        );
        techId = matchingTech ? matchingTech.id : (authenticatedUser?.technicianId || selectedTechId || 'TECH-2');
      }

      const matchingTech = techId ? technicians.find(t => t.id === techId) : undefined;
      const userName = authenticatedUser 
        ? authenticatedUser.name 
        : (matchingTech ? matchingTech.name : getNameForRole(userRole, userEmail));

      onLoginSuccess({
        role: userRole,
        technicianId: techId,
        name: userName,
        email: userEmail,
        isAuthenticated: true,
        needs2FA: false,
      });
    } else {
      setError('Wprowadzony kod 2FA jest nieprawidłowy.');
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetMessage(null);
    setResetLoading(true);

    try {
      const res = await fetch('/api/users/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setResetError(data.message || 'Nie udało się wygenerować kodu.');
      } else {
        setForgotStep('CODE');
        setResetMessage(data.message);
        setCodeHint(data.codeHint || null);
      }
    } catch (err) {
      setResetError('Wystąpił błąd połączenia z serwerem.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetMessage(null);
    setResetLoading(true);

    try {
      const res = await fetch('/api/users/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setResetError(data.message || 'Resetowanie hasła nie powiodło się.');
      } else {
        setUsername(resetEmail);
        setPassword(newPassword);
        setIsForgotOpen(false);
        setSuccessMessage('Hasło zostało pomyślnie zresetowane! Zostało automatycznie wpisane w formularzu. Kliknij przycisk poniżej, aby się zalogować.');
      }
    } catch (err) {
      setResetError('Wystąpił błąd połączenia z serwerem.');
    } finally {
      setResetLoading(false);
    }
  };

  // Naming helper
  const appTitle = config?.appName || 'PGCNC - Portal Serwisowy';
  const appDesc = config?.appDescription || 'Centralny System Zgłoszeń i Serwisu Maszyn CNC (pgcnc.pl)';
  const logoSrc = config?.appLogoUrl || '/pgcnc-logo.jpg';

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 selection:bg-blue-500 selection:text-white font-sans relative overflow-hidden">
      {/* Full panel background graphic image */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-40 filter brightness-95 contrast-110 scale-105 pointer-events-none transition-all duration-700"
        style={{ backgroundImage: `url(${logoSrc})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/60 to-slate-950/90 pointer-events-none" />

      <div className={`w-full max-w-md bg-white overflow-hidden transition-all duration-300 relative z-10 shadow-2xl ${styles.card}`}>
        
        {/* Header decoration */}
        <div className="bg-slate-900/95 p-6 text-white text-center relative overflow-hidden border-b border-slate-800">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-600 rounded-full filter blur-2xl opacity-15 -mr-6 -mt-6"></div>
          <div className="absolute bottom-0 left-0 w-16 h-16 bg-blue-500 rounded-full filter blur-xl opacity-10 -ml-4 -mb-4"></div>
          
          <h1 className="text-xl font-bold tracking-tight font-display relative z-10">{appTitle}</h1>
          <p className="text-xs text-slate-400 mt-1.5 relative z-10">{appDesc}</p>
        </div>

        <div className="p-8">
          {successMessage && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3 flex gap-2 items-center">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg p-3 flex gap-2 items-center">
              <Lock className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!is2FAStage ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Wybierz rolę w systemie
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['COORDINATOR', 'TECHNICIAN', 'ADMINISTRATOR'] as const).map((r) => {
                    const label = r === 'COORDINATOR' ? 'Koordynator' : r === 'TECHNICIAN' ? 'Serwisant' : 'Admin';
                    const active = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleRoleSelect(r)}
                        className={`py-2 px-3 text-xs font-semibold border transition-all duration-150 ${styles.button} ${
                          active
                            ? `${theme.primary} shadow-sm`
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {role === 'TECHNICIAN' && technicians.length > 0 && (
                <div>
                  <label className="block text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" />
                    Wybierz konto serwisanta
                  </label>
                  <div className="relative">
                    <select
                      value={selectedTechId}
                      onChange={(e) => handleTechnicianChange(e.target.value)}
                      className="block w-full pl-3 pr-8 py-2 text-sm bg-blue-50/50 border border-blue-200 text-slate-900 rounded-md focus:ring-2 focus:ring-blue-500 font-medium cursor-pointer"
                    >
                      {technicians.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.email || t.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Adres e-mail (Login)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={`block w-full pl-10 pr-3 py-2 text-sm ${styles.input}`}
                    placeholder="Wpisz adres e-mail"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Hasło dostępowe
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(username || '');
                      setForgotStep('EMAIL');
                      setResetError(null);
                      setResetMessage(null);
                      setCodeHint(null);
                      setIsForgotOpen(true);
                    }}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                  >
                    Zapomniałeś hasła?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`block w-full pl-10 pr-3 py-2 text-sm ${styles.input}`}
                    placeholder="Podaj hasło"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full text-xs font-bold py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer shadow-sm ${theme.primary} ${styles.button}`}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span className="uppercase tracking-wider">Zaloguj się bezpiecznie</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handle2FASubmit} className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-lg text-center">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <h3 className="text-sm font-bold text-slate-800">Kod 2FA został wysłany!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Wysłaliśmy 6-cyfrowy kod uwierzytelniający na numer powiązany z kontem <strong>{getNameForRole(role)}</strong>.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 text-center">
                  Wprowadź kod weryfikacyjny (2FA)
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                  className={`block w-40 mx-auto text-center text-xl font-bold tracking-[0.5em] pl-4 py-2 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-mono`}
                  placeholder="000000"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-xs text-slate-700 flex flex-col gap-1 items-center">
                <span>Wygenerowany kod 2FA:</span>
                <span className={`text-lg font-mono font-extrabold tracking-widest ${theme.primaryText}`}>{generatedCode}</span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIs2FAStage(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold py-2.5 px-4 rounded-lg transition-all"
                >
                  Wstecz
                </button>
                <button
                  type="submit"
                  className={`flex-1 text-xs font-semibold py-2.5 px-4 shadow-sm flex items-center justify-center gap-1 ${theme.primary} ${styles.button}`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Potwierdź 2FA</span>
                </button>
              </div>
            </form>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-bold text-[10px] tracking-wider">LUB MASZ AWARIĘ?</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSelectClientPortal}
            className={`w-full text-xs font-bold py-3 px-4 shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wider ${theme.primary} ${styles.button}`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Zgłoś usterkę jako KLIENT</span>
          </button>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {isForgotOpen && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-slate-900 p-5 text-white flex justify-between items-center border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Przypomnienie i Reset Hasła</h3>
                  <p className="text-[11px] text-slate-400">Weryfikacja e-mail użytkownika</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsForgotOpen(false)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              {resetError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded-lg flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetMessage && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-lg flex flex-col gap-1">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Wysłano weryfikację e-mail!</span>
                  </div>
                  <p className="text-[11px] text-emerald-700">{resetMessage}</p>
                  {codeHint && (
                    <p className="mt-1 bg-white border border-emerald-200 p-2 rounded text-[11px] font-mono font-bold text-slate-800">
                      Kod testowy weryfikacji: <span className="text-blue-600 text-sm tracking-widest">{codeHint}</span>
                    </p>
                  )}
                </div>
              )}

              {forgotStep === 'EMAIL' ? (
                <form onSubmit={handleRequestResetCode} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Wpisz adres e-mail powiązany z Twoim kontem w systemie. Wyślemy unikalny 6-cyfrowy kod weryfikacyjny pozwalający bezpiecznie ustawić nowe hasło.
                  </p>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Adres e-mail logowania
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="Wpisz swój adres e-mail"
                        className="w-full text-xs font-medium border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsForgotOpen(false)}
                      className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800"
                    >
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-lg shadow-xs flex items-center gap-2 cursor-pointer"
                    >
                      {resetLoading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Wyślij kod weryfikacyjny</span>
                          <Send className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Wprowadź kod weryfikacyjny wysłany na e-mail <strong className="text-slate-900">{resetEmail}</strong> oraz podaj nowe hasło dostępowe.
                  </p>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 text-center">
                      6-cyfrowy Kod Weryfikacyjny
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="block w-40 mx-auto text-center text-xl font-bold tracking-[0.4em] pl-4 py-2 border-2 border-blue-500 rounded-xl focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Nowe Hasło Dostępowe
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={3}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Wpisz nowe bezpieczne hasło"
                        className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>

                  <div className="flex justify-between items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotStep('EMAIL')}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      ← Wstecz (zmień email)
                    </button>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded-lg shadow-xs flex items-center gap-2 cursor-pointer"
                    >
                      {resetLoading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Zapisz Nowe Hasło</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
