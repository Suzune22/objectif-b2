import { useEffect, useRef, useState } from 'react'
import { useSettings, setSetting, DEFAULT_SETTINGS } from '../lib/settings'
import { adaptation } from '../lib/plan'
import { AI_MODELS, testKey, explainError } from '../lib/ai'
import { englishVoices, onVoicesReady, speak, ttsSupported, sttSupported, canSpeak } from '../lib/speech'
import { exportData, importData, downloadJson, saveFile } from '../lib/backup'
import { notificationsSupported, requestPermission, buildIcs, checkReminder } from '../lib/reminders'
import { useSyncStatus, syncNow } from '../lib/cloud'
import { useWeb, setAccessCode, forgetAccessCode, deviceLink, tokenFromText, openLink } from '../lib/web'
import { QrCode } from '../components/QrCode'
import { SpeechInput } from '../components/SpeechInput'
import { InstallCard } from '../components/InstallCard'
import { onWeb } from '../lib/web'
import { inArtifact, useCaps } from '../lib/platform'
import { navigate } from '../lib/router'
import { toISODate } from '../lib/dates'
import { db, storageMode } from '../db/db'
import { PageTitle, ConfirmButton } from '../components/ui'

const WEB_LABEL = {
  off: '',
  connecting: '⏳ Connexion au compte en ligne…',
  synced: '☁️ Progrès synchronisés sur tous vos appareils',
  saving: '⏳ Synchronisation en cours…',
  error: '⚠️ Synchronisation en attente',
  unavailable: '💾 Progrès enregistrés sur cet appareil seulement',
} as const

const SYNC_LABEL = {
  off: '',
  connecting: '⏳ Connexion à votre compte…',
  synced: '☁️ Progrès sauvegardés dans votre compte Claude',
  saving: '⏳ Sauvegarde en cours…',
  error: '⚠️ Sauvegarde en attente',
  unavailable: '💾 Progrès enregistrés sur cet appareil seulement',
} as const

export default function Settings() {
  const s = useSettings()
  const caps = useCaps()
  const sync = useSyncStatus()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [keyDraft, setKeyDraft] = useState<string | null>(null)
  const [keyMsg, setKeyMsg] = useState('')
  const [perm, setPerm] = useState(notificationsSupported ? Notification.permission : 'denied')
  const [backupMsg, setBackupMsg] = useState('')
  const [withKey, setWithKey] = useState(false)
  const [pending, setPending] = useState<{ name: string; json: unknown } | null>(null)
  const [icsMsg, setIcsMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const w = useWeb()
  const [codeDraft, setCodeDraft] = useState('')
  const [codeMsg, setCodeMsg] = useState('')
  const [micTest, setMicTest] = useState('')
  const [showLink, setShowLink] = useState(false)
  const [linkMsg, setLinkMsg] = useState('')
  const [pasted, setPasted] = useState('')
  useEffect(() => onVoicesReady(() => setVoices(englishVoices())), [])
  if (!s) return null
  const a = adaptation(s.level)
  const rate = s.ttsRate ?? a.ttsRate

  return (
    <div className="space-y-4">
      <PageTitle title="Paramètres" />

      {onWeb && <InstallCard />}

      {w.sync && (
        <section className="card space-y-3" id="compte">
          <h2 className="h2">Sauvegarde en ligne</h2>
          <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
            <p className="font-semibold">{w.token ? WEB_LABEL[sync.state] || '⏳ Connexion…' : '⏳ Préparation de la sauvegarde en ligne…'}{sync.at && sync.state === 'synced' ? ` · ${new Date(sync.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p>
            {sync.message && <p>{sync.message}</p>}
            {(sync.state === 'synced' || sync.state === 'error') && <button className="btn-secondary" onClick={() => syncNow()}>🔄 Synchroniser maintenant</button>}
          </div>
          <p className="text-sm">Votre progression est sauvegardée <b>automatiquement</b> en ligne, sans compte ni mot de passe. Pour la retrouver sur votre téléphone ou un autre ordinateur, reliez-le une seule fois :</p>
          {w.token && (!showLink ? (
            <button className="btn-primary w-full" onClick={() => setShowLink(true)}>📱 Ajouter un autre appareil</button>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="text-sm"><b>Avec l'appareil photo</b> de l'autre appareil, scannez ce code :</p>
              <QrCode text={deviceLink()} label="QR code pour relier un autre appareil" />
              <p className="text-sm"><b>Ou</b> envoyez-vous ce lien (WhatsApp, e-mail) et ouvrez-le sur l'autre appareil :</p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-secondary" onClick={async () => { try { await navigator.clipboard.writeText(deviceLink()); setLinkMsg('Lien copié ✓') } catch { setLinkMsg(deviceLink()) } }}>📋 Copier le lien</button>
                {typeof navigator.share === 'function'
                  ? <button className="btn-secondary" onClick={() => navigator.share({ title: 'Objectif B2', text: 'Ouvrir ma progression Objectif B2 sur cet appareil', url: deviceLink() }).catch(() => {})}>📤 Envoyer</button>
                  : <span />}
              </div>
              {linkMsg && <p className="break-all text-sm">{linkMsg}</p>}
              <p className="muted">⚠️ Ce lien est personnel : il donne accès à votre progression. Ne le partagez pas avec d'autres personnes. Pour elles, partagez seulement l'adresse du site.</p>
              <button className="btn-ghost text-sm" onClick={() => { setShowLink(false); setLinkMsg('') }}>Fermer</button>
            </div>
          ))}
          <details className="text-sm">
            <summary className="cursor-pointer">J'ai déjà un lien venant d'un autre appareil</summary>
            <form className="mt-2 space-y-2" onSubmit={(e) => {
              e.preventDefault()
              const t = tokenFromText(pasted)
              if (!t) { setLinkMsg('Lien non reconnu : collez le lien complet.'); return }
              if (t === w.token) { setLinkMsg('Cet appareil est déjà relié à ce lien ✓'); return }
              setPasted(''); openLink(t)
            }}>
              <label className="label" htmlFor="paste-link">Collez le lien ici</label>
              <input id="paste-link" className="input" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="https://…#lier=…" autoComplete="off" />
              <button type="submit" className="btn-secondary w-full" disabled={!pasted.trim()}>Relier cet appareil</button>
              {linkMsg && !showLink && <p className="text-sm" role="status">{linkMsg}</p>}
            </form>
          </details>
        </section>
      )}

      <section className="card space-y-3">
        <h2 className="h2">Affichage</h2>
        <div className="grid grid-cols-3 gap-2">
          {(['system', 'light', 'dark'] as const).map((t) => <button key={t} onClick={() => setSetting('theme', t)} aria-pressed={s.theme === t} className={`btn ${s.theme === t ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{t === 'system' ? 'Auto' : t === 'light' ? '☀️ Clair' : '🌙 Sombre'}</button>)}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Objectif et calendrier</h2>
        <div><label className="label" htmlFor="deadline">Date de mon objectif (entretien, certification B2…)</label><input id="deadline" type="date" className="input" value={s.deadline} onChange={(e) => e.target.value && setSetting('deadline', e.target.value)} /></div>
        <div><label className="label" htmlFor="start">Début du plan</label><input id="start" type="date" className="input" value={s.startDate} onChange={(e) => e.target.value && setSetting('startDate', e.target.value)} /></div>
        <div>
          <label className="label" htmlFor="npd">Nouveaux mots par jour</label>
          <select id="npd" className="input" value={s.newPerDay ?? ''} onChange={(e) => setSetting('newPerDay', e.target.value ? Number(e.target.value) : null)}>
            <option value="">Selon mon niveau ({a.newPerDay})</option>
            {[5, 10, 15, 20, 25, 30, 40].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <label className="flex min-h-10 items-center gap-2"><input id="expose-on" type="checkbox" className="h-5 w-5" checked={s.exposeOn} onChange={() => setSetting('exposeOn', !s.exposeOn)} /> Afficher l’exposé du jour (10 min) dans la séance</label>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Rappel quotidien</h2>
        <div><label className="label" htmlFor="rt">Heure de la séance</label><input id="rt" type="time" className="input" value={s.reminderTime} onChange={(e) => setSetting('reminderTime', e.target.value)} /></div>
        {inArtifact ? (
          <p className="text-sm">Cette page ne peut pas envoyer de notification. Le plus fiable : créez une alarme ou un événement récurrent sur votre téléphone, du lundi au samedi à {s.reminderTime}, intitulé « Séance d'anglais (60 min) ».</p>
        ) : (
          <>
            <label className="flex min-h-10 items-center gap-2"><input id="reminder-on" type="checkbox" className="h-5 w-5" checked={s.reminderOn} onChange={async () => { if (!s.reminderOn && notificationsSupported) setPerm(await requestPermission()); await setSetting('reminderOn', !s.reminderOn) }} /> Activer la notification</label>
            {s.reminderOn && perm !== 'granted' && <p className="text-sm text-amber-700 dark:text-amber-300">Les notifications ne sont pas autorisées par le navigateur. <button className="underline" onClick={async () => setPerm(await requestPermission())}>Autoriser</button></p>}
            {s.reminderOn && perm === 'granted' && <button className="btn-secondary" onClick={async () => { await setSetting('lastReminder', ''); await setSetting('reminderTime', '00:00'); await checkReminder(); await setSetting('reminderTime', s.reminderTime) }}>Tester la notification</button>}
            <p className="muted">La notification ne s'affiche que si l'application est ouverte ou utilisée récemment. Pour un rappel garanti, même téléphone verrouillé, ajoutez la séance à votre agenda :</p>
            <button className="btn-secondary w-full" onClick={async () => {
              const ics = buildIcs(s.reminderTime, s.startDate < toISODate() ? toISODate() : s.startDate, '2027-06-30', location.protocol.startsWith('http') ? location.href.split('#')[0] : '')
              setIcsMsg(await saveFile('seance-anglais.ics', ics, 'text/calendar'))
            }}>📅 Ajouter à mon agenda (.ics, lun.–sam.)</button>
            {icsMsg && <p className="text-sm">{icsMsg}</p>}
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Voix et micro</h2>
        {ttsSupported && (
          <div>
            <label className="label" htmlFor="voice">Voix anglaise</label>
            <select id="voice" className="input" value={s.ttsVoice} onChange={(e) => setSetting('ttsVoice', e.target.value)}>
              <option value="">Automatique : la plus naturelle{voices[0] ? ` (${voices[0].name})` : ''}</option>
              {voices.map((v, i) => <option key={v.voiceURI} value={v.voiceURI}>{i < 3 ? '★ ' : ''}{v.name} ({v.lang})</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="rate">Vitesse : {rate.toFixed(2)}× {s.ttsRate == null && '(adaptée au niveau)'}</label>
          <input id="rate" type="range" min="0.6" max="1.2" step="0.05" className="w-full" value={rate} onChange={(e) => setSetting('ttsRate', Number(e.target.value))} />
        </div>
        {canSpeak() ? <button className="btn-secondary" onClick={() => speak('Hello! I am a mining engineer, and I am improving my English.', { rate, voiceURI: s.ttsVoice })}>🔊 Tester la voix</button>
          : <p className="text-sm text-red-600">Aucune voix disponible sur cet appareil : lisez les textes à la place.</p>}
        {ttsSupported && <p className="muted">Les voix marquées ★ sont les plus naturelles de cet appareil. Si la voix reste robotique : sur Android, installez « Services de reconnaissance et de synthèse vocale de Google » (Play Store) et choisissez une voix anglaise ; sur iPhone, Réglages → Accessibilité → Contenu énoncé → Voix → Anglais, téléchargez une voix « améliorée » ; sur ordinateur, Microsoft Edge propose des voix très naturelles (« Online (Natural) »).</p>}
        {inArtifact && caps.tts && <p className="muted">Si l'appareil n'a pas de voix anglaise, la voix de Claude prend le relais automatiquement.</p>}
        <p className="muted">
          Micro (réponses orales) : {inArtifact
            ? caps.dictation ? '✓ dictée disponible (autorisation demandée au premier usage)' : caps.ready ? '✗ non proposé dans cette vue : ouvrez la page dans Chrome, ou tapez vos réponses' : '…'
            : sttSupported ? '✓ disponible' : '✗ indisponible sur ce navigateur : ouvrez le site dans Chrome (Android, ordinateur) ou Safari (iPhone), pas dans WhatsApp ou Facebook'}
        </p>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">🎙️ Tester le micro</summary>
          <div className="mt-2"><SpeechInput value={micTest} onChange={setMicTest} /></div>
        </details>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Correction par l'IA</h2>
        {inArtifact ? (
          <>
            <p className="text-sm">L'IA de votre compte Claude corrige vos écrits (note IELTS estimée, explications en français) et analyse vos réponses d'entretien. Aucune clé n'est nécessaire.</p>
            <p className="muted">À la première analyse, la page vous demande l'autorisation d'utiliser Claude. Chaque analyse compte dans votre utilisation habituelle de Claude.</p>
            <p className="text-sm">État : {caps.sample ? '✓ disponible' : caps.ready ? '✗ indisponible dans cette vue' : '…'}</p>
          </>
        ) : (
          <>
            {w.ai && (s.apiKey ? <p className="text-sm font-semibold">✓ Votre clé API est utilisée sur cet appareil.</p> : w.valid ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold">✓ Correction par IA activée sur cet appareil (code d'accès enregistré).</p>
                <ConfirmButton label="Retirer le code de cet appareil" confirmLabel="Retirer" className="btn-ghost text-red-600"
                  hint="La correction par IA sera désactivée sur cet appareil. Votre progression n'est pas touchée."
                  onConfirm={async () => { forgetAccessCode(); setCodeMsg('Code retiré de cet appareil.') }} />
              </div>
            ) : (
              <form className="space-y-2" onSubmit={async (e) => {
                e.preventDefault()
                if (!codeDraft.trim()) return
                setCodeMsg('Vérification…')
                try { await setAccessCode(codeDraft); setCodeDraft(''); setCodeMsg('Code accepté ✓ La correction par IA est activée.') } catch (err) {
                  const c = (err as { code?: string }).code
                  setCodeMsg(c === 'bad_code' ? 'Code inconnu. Vérifiez les majuscules et les espaces.' : c === 'offline' ? 'Pas de connexion Internet.' : 'Vérification impossible pour le moment. Réessayez.')
                }
              }}>
                <p className="text-sm">La correction par IA est réservée aux personnes qui ont reçu un <b>code d'accès</b>. Saisissez-le une fois sur cet appareil :</p>
                <label className="label" htmlFor="access-code">Code d'accès</label>
                <input id="access-code" type="password" autoComplete="current-password" className="input" value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} />
                <button type="submit" className="btn-primary w-full" disabled={!codeDraft.trim()}>Valider le code</button>
              </form>
            ))}
            {w.ai && codeMsg && <p className="text-sm" role="status">{codeMsg}</p>}
            <details open={!w.ai}>
            <summary className={w.ai ? 'cursor-pointer text-sm' : 'hidden'}>Utiliser ma propre clé API (facultatif)</summary>
            <div className="space-y-3 pt-2">
            <p className="text-sm">Avec une clé API Claude, l'application corrige vos écrits (note IELTS estimée, explications en français) et analyse vos réponses d'entretien. Sans clé, tout le reste fonctionne.</p>
            <p className="muted">Créez une clé sur console.anthropic.com (paiement à l'usage). Elle reste sur cet appareil et n'est envoyée qu'à l'API d'Anthropic. Elle n'est pas incluse dans les sauvegardes, sauf si vous le demandez.</p>
            <div>
              <label className="label" htmlFor="key">Clé API</label>
              <input id="key" type="password" autoComplete="off" className="input" placeholder="sk-ant-…" value={keyDraft ?? s.apiKey} onChange={(e) => setKeyDraft(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="model">Modèle</label>
              <select id="model" className="input" value={s.aiModel} onChange={(e) => setSetting('aiModel', e.target.value)}>{AI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-primary" onClick={async () => { await setSetting('apiKey', (keyDraft ?? s.apiKey).trim()); setKeyDraft(null); setKeyMsg('Clé enregistrée ✓') }}>Enregistrer</button>
              <button className="btn-secondary" disabled={!(keyDraft ?? s.apiKey)} onClick={async () => { setKeyMsg('Test en cours…'); try { const r = await testKey((keyDraft ?? s.apiKey).trim(), s.aiModel); setKeyMsg(`Connexion réussie ✓ (réponse : ${r})`) } catch (e) { setKeyMsg(explainError(e)) } }}>Tester</button>
            </div>
            {s.apiKey && <button className="btn-ghost text-red-600" onClick={async () => { await setSetting('apiKey', ''); setKeyDraft(null); setKeyMsg('Clé supprimée') }}>Supprimer la clé</button>}
            {keyMsg && <p className="text-sm">{keyMsg}</p>}
            </div>
            </details>
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Sauvegarde</h2>
        {inArtifact ? (
          <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
            <p className="font-semibold">{SYNC_LABEL[sync.state]}{sync.at && sync.state === 'synced' ? ` · ${new Date(sync.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p>
            {sync.message && <p>{sync.message}</p>}
            <p className="muted">Vos progrès sont enregistrés dans un espace privé de votre compte Claude : vous les retrouvez sur téléphone et ordinateur en ouvrant cette même page avec ce compte.</p>
            {(sync.state === 'synced' || sync.state === 'error') && <button className="btn-secondary" onClick={() => syncNow()}>🔄 Synchroniser maintenant</button>}
          </div>
        ) : (
          w.sync && w.token ? <p className="muted">✓ Vos progrès sont enregistrés automatiquement sur cet appareil et sauvegardés en ligne (voir « Sauvegarde en ligne »). Un export de temps en temps reste une précaution utile.</p> : <p className="muted">✓ Vos progrès sont enregistrés automatiquement sur cet appareil, à chaque exercice, même hors connexion{storageMode === 'memory' ? " (et seulement tant que la page est ouverte : ce navigateur bloque l'enregistrement pour ce fichier)" : ''}. Exportez-les régulièrement, par exemple chaque dimanche, et gardez le fichier sur Google Drive ou par e-mail.</p>
        )}
        <p className="muted">Le fichier de sauvegarde (.json) permet aussi de passer du fichier HTML à la page en ligne, ou de changer d'appareil.</p>
        {!inArtifact && <label className="flex items-center gap-2 text-sm"><input id="with-key" type="checkbox" checked={withKey} onChange={() => setWithKey(!withKey)} /> Inclure la clé API dans le fichier (déconseillé)</label>}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={async () => setBackupMsg(await downloadJson(await exportData(withKey), `objectif-b2-${toISODate()}.json`))}>⬇ Exporter</button>
          <button className="btn-secondary" onClick={() => file.current?.click()}>⬆ Importer</button>
        </div>
        <input ref={file} id="import-file" type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try { setPending({ name: f.name, json: JSON.parse(await f.text()) }); setBackupMsg('') } catch { setBackupMsg("Ce fichier n'est pas un fichier JSON lisible.") }
        }} />
        {pending && (
          <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40" role="alertdialog" aria-label="Confirmer l'import">
            <p>Importer « {pending.name} » remplacera toutes les données actuelles{inArtifact ? ', ici et dans votre compte' : ' de cet appareil'}.</p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-primary" onClick={async () => {
                try { const c = await importData(pending.json); setBackupMsg(`Import réussi ✓ (${c.cards} cartes, ${c.timelog} activités, ${c.writings} textes)`) } catch (err) { setBackupMsg(`Échec de l'import : ${err instanceof Error ? err.message : String(err)}`) }
                setPending(null)
              }}>Importer</button>
              <button className="btn-secondary" onClick={() => setPending(null)}>Annuler</button>
            </div>
          </div>
        )}
        {backupMsg && <p className="text-sm">{backupMsg}</p>}
      </section>

      <section className="card space-y-2">
        <h2 className="h2 text-red-600">Zone dangereuse</h2>
        <ConfirmButton
          label="Réinitialiser l'application"
          confirmLabel="Tout effacer"
          className="btn-secondary w-full text-red-600"
          hint={`Effacer tous les progrès, cartes, textes et réglages${inArtifact ? ', ici et dans votre compte' : ''} ? Exportez une sauvegarde avant.`}
          onConfirm={async () => {
            await Promise.all(db.tables.map((t) => t.clear()))
            await setSetting('theme', DEFAULT_SETTINGS.theme)
            navigate('accueil')
          }}
        />
      </section>
      <p className="muted text-center text-xs">Objectif B2 v2.0 · anglais professionnel des mines, du pétrole et de l'énergie · {inArtifact ? 'page claude.ai' : w.sync && w.token ? 'sauvegarde en ligne · fonctionne hors ligne' : 'fonctionne hors ligne'}</p>
    </div>
  )
}
