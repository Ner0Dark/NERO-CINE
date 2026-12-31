import React, { useEffect, useRef, useState } from 'react';
import {
  UserRound, Camera, Image as ImageIcon, Video, Upload, Trash2, LockKeyhole,
  Eye, EyeOff, LogOut, CheckCircle2, AlertCircle, ShieldCheck, LoaderCircle
} from 'lucide-react';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

function getVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number(video.duration);
      URL.revokeObjectURL(url);
      if (Number.isFinite(duration) && duration > 0) resolve(duration);
      else reject(new Error('Não foi possível verificar a duração deste vídeo.'));
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler este vídeo. Tente MP4 ou WebM.'));
    };
    video.src = url;
  });
}

export function ProfilePanel({
  mediaAllowed, achievements, user, profile, profileLoading, supabaseReady, onSaveName, onUploadMedia,
  onRemoveMedia, onChangePassword, onLogout
}) {
  const [displayName, setDisplayName] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [mediaBusy, setMediaBusy] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const avatarInput = useRef(null);
  const bannerInput = useRef(null);

  useEffect(() => {
    setDisplayName(profile?.display_name || user?.email?.split('@')[0] || 'Cinéfilo');
  }, [profile?.display_name, user?.id, user?.email]);

  function notify(type, text) {
    setNotice({ type, text });
  }

  async function saveName(event) {
    event.preventDefault();
    const name = displayName.trim();
    if (name.length < 2 || name.length > 32) {
      notify('error', 'O nome precisa ter entre 2 e 32 caracteres.');
      return;
    }
    setNameBusy(true);
    notify('', '');
    try {
      await onSaveName(name);
      notify('success', 'Nome de exibição atualizado.');
    } catch (error) {
      notify('error', error?.message || 'Não foi possível salvar seu nome.');
    } finally {
      setNameBusy(false);
    }
  }

  async function selectMedia(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    notify('', '');

    const isAvatar = kind === 'avatar';
    if (!file.size) { notify('error', 'Esse arquivo está vazio. Escolha outro arquivo.'); return; }
    const allowedTypes = isAvatar ? IMAGE_TYPES : [...IMAGE_TYPES, ...VIDEO_TYPES];
    if (!allowedTypes.includes(file.type)) {
      notify('error', isAvatar
        ? 'Use uma imagem JPG, PNG, WebP, AVIF ou GIF.'
        : 'Use uma imagem JPG, PNG, WebP, AVIF ou GIF, ou um vídeo MP4, WebM ou MOV.');
      return;
    }

    const maxBytes = isAvatar ? 5 * 1024 * 1024 : (file.type.startsWith('video/') ? 20 : 8) * 1024 * 1024;
    if (file.size > maxBytes) {
      notify('error', isAvatar ? 'A foto de perfil deve ter no máximo 5 MB.' : file.type.startsWith('video/')
        ? 'O vídeo do banner deve ter no máximo 20 MB.'
        : 'A imagem do banner deve ter no máximo 8 MB.');
      return;
    }

    if (!isAvatar && file.type.startsWith('video/')) {
      try {
        const duration = await getVideoDuration(file);
        if (duration > 15) {
          notify('error', 'O vídeo do banner pode ter no máximo 15 segundos.');
          return;
        }
      } catch (error) {
        notify('error', error?.message || 'Não foi possível validar o vídeo.');
        return;
      }
    }

    setMediaBusy(kind);
    try {
      await onUploadMedia(kind, file);
      notify('success', isAvatar ? 'Foto de perfil atualizada.' : 'Banner atualizado.');
    } catch (error) {
      notify('error', error?.message || 'Não foi possível enviar o arquivo.');
    } finally {
      setMediaBusy('');
    }
  }

  async function removeMedia(kind) {
    setMediaBusy(kind);
    notify('', '');
    try {
      await onRemoveMedia(kind);
      notify('success', kind === 'avatar' ? 'Foto de perfil removida.' : 'Banner removido.');
    } catch (error) {
      notify('error', error?.message || 'Não foi possível remover o arquivo.');
    } finally {
      setMediaBusy('');
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    notify('', '');
    if (!currentPassword) return notify('error', 'Informe sua senha atual.');
    if (newPassword.length < 6) return notify('error', 'A nova senha precisa ter pelo menos 6 caracteres.');
    if (newPassword !== confirmPassword) return notify('error', 'A confirmação não corresponde à nova senha.');
    if (currentPassword === newPassword) return notify('error', 'Escolha uma senha diferente da atual.');

    setPasswordBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('success', 'Senha alterada com sucesso.');
    } catch (error) {
      notify('error', error?.message || 'Não foi possível alterar a senha.');
    } finally {
      setPasswordBusy(false);
    }
  }

  const displayLabel = profile?.display_name || user?.email?.split('@')[0] || 'Cinéfilo';

  return <section className="profile-page">
    <div className="profile-page-intro">
      <div>
        <span className="eyebrow"><UserRound size={14}/> SUA ÁREA PESSOAL</span>
        <h2>Seu perfil, sua identidade.</h2>
        <p>Personalize sua presença no NERO CINE e mantenha sua conta protegida.</p>
      </div>
      <span className="profile-free-badge"><ShieldCheck size={14}/> Conta gratuita</span>
    </div>

    <section className="profile-banner-card" aria-label="Prévia do perfil">
      <div className={`profile-banner-preview ${profile?.banner_type === 'video' ? 'has-video' : ''}`}>
        {profile?.banner_url && profile.banner_type === 'video'
          ? <video key={profile.banner_url} src={profile.banner_url} autoPlay muted loop playsInline preload="metadata" aria-label="Banner animado do perfil" />
          : profile?.banner_url && <img src={profile.banner_url} alt="Banner personalizado do perfil" />}
        <div className="profile-banner-shade" />
        <div className="profile-banner-caption"><span>NERO CINE / PERFIL</span><b>{displayLabel}</b></div>
        <span className="profile-banner-kind">{profile?.banner_type === 'video' ? <><Video size={13}/> VÍDEO EM LOOP</> : profile?.banner_type === 'gif' ? <><ImageIcon size={13}/> GIF ANIMADO</> : profile?.banner_url ? <><ImageIcon size={13}/> IMAGEM ESTÁTICA</> : 'BANNER PERSONALIZÁVEL'}</span>
      </div>
      <div className="profile-identity-row">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="Foto de perfil" /> : <UserRound size={38}/>}
          </div>
          <span className="profile-avatar-online" title="Conta conectada" />
        </div>
        <div className="profile-identity-copy"><b>{displayLabel}</b><span>{user?.email || 'Conta NERO CINE'}</span></div>
        <span className="profile-member-label">MEMBRO NERO CINE</span>
      </div>
    </section>

    {!supabaseReady && <div className="profile-feedback error"><AlertCircle size={16}/> O Supabase ainda não está conectado. Configure as variáveis de ambiente para salvar seu perfil.</div>}
    {profileLoading && <div className="profile-loading"><LoaderCircle size={17}/> Carregando dados do perfil...</div>}
    {notice.text && <div className={`profile-feedback ${notice.type}`} role="status">{notice.type === 'success' ? <CheckCircle2 size={16}/> : <AlertCircle size={16}/>} {notice.text}</div>}

    {achievements}
    <div className="profile-settings-grid">
      <section className="profile-settings-card">
        <div className="profile-card-heading"><span className="profile-card-icon"><Camera size={18}/></span><div><h3>Identidade</h3><p>Escolha como você aparece no NERO CINE.</p></div></div>
        <div className="profile-avatar-editor">
          <div className="profile-avatar large">{profile?.avatar_url ? <img src={profile.avatar_url} alt="Prévia da foto"/> : <UserRound size={34}/>}</div>
          <div><b>{!mediaAllowed&&'🔒 '}Foto de perfil</b><small>JPG, PNG, WebP, AVIF ou GIF animado · até 5 MB</small><div className="profile-inline-actions"><button type="button" className="profile-action-button" disabled={!supabaseReady || !mediaAllowed || !!mediaBusy} onClick={()=>avatarInput.current?.click()}><Upload size={14}/> {mediaBusy==='avatar'?'Enviando...':'Enviar foto'}</button>{profile?.avatar_url && <button type="button" className="profile-text-button" disabled={!mediaAllowed || !!mediaBusy} onClick={()=>removeMedia('avatar')}><Trash2 size={13}/> Remover</button>}</div></div>
          <input ref={avatarInput} className="profile-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={event=>selectMedia(event,'avatar')}/>
        </div>
        <form className="profile-name-form" onSubmit={saveName}>
          <label htmlFor="nero-display-name">Nome de exibição</label>
          <input id="nero-display-name" type="text" minLength={2} maxLength={32} value={displayName} onChange={event=>setDisplayName(event.target.value)} placeholder="Como quer ser chamado?" disabled={!supabaseReady || nameBusy}/>
          <small>Esse é o nome que o NERO CINE usará para chamar você.</small>
          <button className="primary-btn" disabled={!supabaseReady || nameBusy || profileLoading}>{nameBusy?'Salvando...':'Salvar nome'}</button>
        </form>
      </section>

      <section className="profile-settings-card profile-banner-settings">
        <div className="profile-card-heading"><span className="profile-card-icon"><ImageIcon size={18}/></span><div><h3>{!mediaAllowed&&'🔒 '}Banner personalizado</h3><p>Uma capa que combina com seu estilo.</p></div></div>
        <div className="profile-banner-mini">
          {profile?.banner_url && profile.banner_type === 'video'
            ? <video key={`mini-${profile.banner_url}`} src={profile.banner_url} autoPlay muted loop playsInline preload="metadata" />
            : profile?.banner_url && <img src={profile.banner_url} alt="Prévia do banner"/>}
          {!profile?.banner_url && <div className="profile-banner-placeholder"><ImageIcon size={25}/><span>SEU BANNER</span></div>}
          <div className="profile-banner-mini-overlay"><span>{profile?.banner_type === 'video' || profile?.banner_type === 'gif' ? 'ANIMADO' : 'ESTÁTICO'}</span></div>
        </div>
        <div className="profile-upload-actions">
          <button type="button" className="profile-action-button" disabled={!supabaseReady || !mediaAllowed || !!mediaBusy} onClick={()=>bannerInput.current?.click()}><Upload size={14}/> {mediaBusy==='banner'?'Enviando...':'Escolher imagem, GIF ou vídeo'}</button>
          {profile?.banner_url && <button type="button" className="profile-text-button" disabled={!mediaAllowed || !!mediaBusy} onClick={()=>removeMedia('banner')}><Trash2 size={13}/> Remover banner</button>}
          <input ref={bannerInput} className="profile-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime" onChange={event=>selectMedia(event,'banner')}/>
        </div>
        <div className="profile-file-rules"><span><ImageIcon size={13}/> Imagem ou GIF: até 8 MB</span><span><Video size={13}/> Vídeo: até 20 MB e 15 s</span><small>GIFs e vídeos são reproduzidos automaticamente em loop. Vídeos ficam sem áudio; o banner se ajusta às telas.</small></div>
      </section>

      <section className="profile-settings-card profile-security-card">
        <div className="profile-card-heading"><span className="profile-card-icon"><LockKeyhole size={18}/></span><div><h3>Segurança da conta</h3><p>Altere sua senha com confirmação da senha atual.</p></div></div>
        <form className="profile-password-form" onSubmit={changePassword}>
          <label htmlFor="nero-current-password">Senha atual</label>
          <div className="profile-password-field"><input id="nero-current-password" type={showPasswords?'text':'password'} autoComplete="current-password" value={currentPassword} onChange={event=>setCurrentPassword(event.target.value)} required disabled={!supabaseReady || passwordBusy}/><button type="button" onClick={()=>setShowPasswords(value=>!value)} aria-label={showPasswords?'Ocultar senhas':'Mostrar senhas'}>{showPasswords?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
          <label htmlFor="nero-new-password">Nova senha</label>
          <input id="nero-new-password" type={showPasswords?'text':'password'} autoComplete="new-password" minLength={6} value={newPassword} onChange={event=>setNewPassword(event.target.value)} required disabled={!supabaseReady || passwordBusy} placeholder="Mínimo de 6 caracteres"/>
          <label htmlFor="nero-confirm-password">Confirmar nova senha</label>
          <input id="nero-confirm-password" type={showPasswords?'text':'password'} autoComplete="new-password" minLength={6} value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)} required disabled={!supabaseReady || passwordBusy} placeholder="Digite novamente a nova senha"/>
          <button className="primary-btn" disabled={!supabaseReady || passwordBusy}>{passwordBusy?'Atualizando senha...':'Atualizar senha'}</button>
        </form>
      </section>

      <section className="profile-settings-card profile-account-card">
        <div className="profile-card-heading"><span className="profile-card-icon"><ShieldCheck size={18}/></span><div><h3>Sua conta</h3><p>Dados de acesso e sessão.</p></div></div>
        <div className="profile-account-detail"><span>E-MAIL CADASTRADO</span><b>{user?.email || '—'}</b><small>A senha nunca é exibida pelo NERO CINE.</small></div>
        <button type="button" className="profile-logout-button" onClick={onLogout}><LogOut size={16}/> Sair da conta</button>
      </section>
    </div>
  </section>;
}
