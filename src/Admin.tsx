import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Ligne = {
  quantite: number
  prix_unitaire: number
  produits: { nom: string } | null
}

type Commande = {
  id: string
  numero: number
  numero_boutique: number | null
  livreur_id: string | null
  token: string | null
  boutique_id: string
  boutiques: { nom: string } | null
  adresse_livraison: string
  telephone_client: string | null
  total: number
  statut: string
  created_at: string
  surplus_livraison: number | null
  montant_encaisse: number | null
  raison_refus: string | null
  note_livreur: string | null
  feedback_client: string | null
  frais_livraison_base: number | null
  commande_items: Ligne[]
}

type Livreur = { id: string; nom: string; telephone: string; zone: string; actif: boolean }

const STATUTS = ['en_attente', 'acceptee', 'en_route', 'livree', 'annulee', 'refusee']

const LIBELLES: Record<string, string> = {
  en_attente: 'في الانتظار',
  acceptee: 'مقبولة',
  en_route: 'في الطريق',
  livree: 'تم التوصيل',
  annulee: 'ملغاة',
  refusee: 'مرفوضة',
}

const MESSAGES_CLIENT: Record<string, string> = {
  acceptee: 'تم قبول طلبيتك، وجاري تجهيزها.',
  en_route: 'طلبيتك في الطريق إليك.',
  livree: 'تم توصيل طلبيتك، شكراً لك!',
  refusee: 'تعذّر توصيل طلبيتك، تواصل مع المحل لمعرفة التفاصيل.',
}

const COLONNES = [
  'id',
  'numero',
  'numero_boutique',
  'token',
  'boutique_id',
  'livreur_id',
  'adresse_livraison',
  'telephone_client',
  'total',
  'statut',
  'created_at',
  'surplus_livraison',
  'montant_encaisse',
  'raison_refus',
  'note_livreur',
  'feedback_client',
  'frais_livraison_base',
  'boutiques(nom)',
  'commande_items(quantite, prix_unitaire, produits(nom))',
].join(', ')

async function verifierAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  return !error && !!data
}

function normaliser(t: string) {
  return t
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/abdel|abdal|abdul|abdal|abd|abb/g, 'abd')
}

function trouverLivreur(adresse: string, livreurs: Livreur[]) {
  const texte = normaliser(adresse)
  return livreurs.find(l => l.actif && texte.includes(normaliser(l.zone))) ?? null
}

function fraisBase(c: Commande) {
  if (c.frais_livraison_base != null) return c.frais_livraison_base
  return 200
}

// الحساب العام = المنتجات + التوصيل + الزيادة (= المستلم)
function totalFinal(c: Commande) {
  return c.total + (c.surplus_livraison ?? 0)
}

function lienLivreur(c: Commande, livreur: Livreur) {
  const produits = c.commande_items
    .map(l => `${l.produits?.nom ?? ''} × ${l.quantite}`)
    .join('، ')
  const lienSuivi = `${window.location.origin}/livreur/${c.token ?? ''}`
  const texte =
    `طلبية رقم ${c.numero}\n` +
    `المحل: ${c.boutiques?.nom ?? '—'}\n` +
    `العنوان: ${c.adresse_livraison}\n` +
    `الهاتف: ${c.telephone_client ?? '—'}\n` +
    `المنتجات: ${produits}\n` +
    `المبلغ لي تقبضو من الزبون: ${c.total} DA (+ الزيادة حسب المسافة)\n\n` +
    `لتحديث الحالة: ${lienSuivi}`
  const numero = livreur.telephone.replace(/^0/, '213')
  return `https://wa.me/${numero}?text=${encodeURIComponent(texte)}`
}

function lienClient(c: Commande) {
  const texte =
    `طلبيتك رقم ${c.numero}\n` +
    (MESSAGES_CLIENT[c.statut] ?? '') +
    `\n\nتتبع طلبيتك: ${window.location.origin}/suivi`
  const numero = (c.telephone_client ?? '').replace(/^0/, '213')
  return `https://wa.me/${numero}?text=${encodeURIComponent(texte)}`
}

function lienCarte(adresse: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`
}

function estAujourdhui(date: string) {
  const d = new Date(date)
  const maintenant = new Date()
  return d.getDate() === maintenant.getDate() &&
    d.getMonth() === maintenant.getMonth() &&
    d.getFullYear() === maintenant.getFullYear()
}

function statsLivreur(commandes: Commande[]) {
  const livrees = commandes.filter(c => c.statut === 'livree')
  return {
    nbLivrees: livrees.length,
    montant: livrees.reduce((somme, c) => somme + (c.montant_encaisse ?? 0), 0),
    nbRefusees: commandes.filter(c => c.statut === 'refusee').length,
  }
}

function exporterCsv(lignes: Commande[]) {
  const entete = ['numero', 'numero_boutique', 'date', 'boutique', 'adresse', 'telephone', 'produits', 'livraison', 'surplus', 'total_final', 'montant_encaisse', 'statut', 'raison_refus', 'feedback_client']
  const echapper = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const corps = lignes.map(c => [
    c.numero,
    c.numero_boutique ?? '',
    new Date(c.created_at).toLocaleString('fr-DZ'),
    c.boutiques?.nom ?? '',
    c.adresse_livraison,
    c.telephone_client ?? '',
    c.total - fraisBase(c),
    fraisBase(c),
    c.surplus_livraison ?? 0,
    totalFinal(c),
    c.montant_encaisse ?? '',
    LIBELLES[c.statut] ?? c.statut,
    c.raison_refus ?? '',
    c.feedback_client ?? '',
  ].map(echapper).join(';'))
  const contenu = '\uFEFF' + [entete.join(';'), ...corps].join('\n')
  const blob = new Blob([contenu], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `commandes_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function Admin() {
  const [verification, setVerification] = useState(true)
  const [ok, setOk] = useState(false)
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreurConnexion, setErreurConnexion] = useState<string | null>(null)
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [livreurs, setLivreurs] = useState<Livreur[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [boutiqueChoisie, setBoutiqueChoisie] = useState<string>('toutes')
  const [statutChoisi, setStatutChoisi] = useState<string>('tous')
  const [recherche, setRecherche] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session
      setOk(session ? await verifierAdmin(session.user.id) : false)
      setVerification(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setOk(session ? await verifierAdmin(session.user.id) : false)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  async function charger() {
    const { data, error } = await supabase
      .from('commandes')
      .select(COLONNES)
      .order('created_at', { ascending: false })

    if (error) setErreur(error.message)
    else setCommandes((data as unknown as Commande[]) ?? [])
  }

  async function chargerLivreurs() {
    const { data } = await supabase.from('livreurs').select('id, nom, telephone, zone, actif')
    setLivreurs((data as Livreur[]) ?? [])
  }

  useEffect(() => {
    if (ok) {
      charger()
      chargerLivreurs()
    }
  }, [ok])

  async function changerStatut(id: string, statut: string) {
    const { error } = await supabase.from('commandes').update({ statut }).eq('id', id)
    if (error) setErreur(error.message)
    else charger()
  }

  // يحفظ الموصّل في الطلبية عند الضغط على رابط الإرسال
  async function assignerLivreur(commandeId: string, livreurId: string) {
    const { error } = await supabase
      .from('commandes')
      .update({ livreur_id: livreurId })
      .eq('id', commandeId)
    if (error) setErreur(error.message)
    else charger()
  }

  async function connecter() {
    setErreurConnexion(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: motDePasse,
    })

    if (error) {
      setErreurConnexion('الإيميل ولا كلمة السر غالطين.')
      return
    }

    if (!(await verifierAdmin(data.user.id))) {
      await supabase.auth.signOut()
      setErreurConnexion('هذا الحساب ماعندوش صلاحية الأدمين.')
      return
    }

    setMotDePasse('')
    setOk(true)
  }

  async function deconnecter() {
    await supabase.auth.signOut()
    setOk(false)
    setCommandes([])
  }

  const listeBoutiques = Array.from(
    new Map(
      commandes.map(c => [c.boutique_id, c.boutiques?.nom ?? 'بدون اسم'])
    ).entries()
  )

  const commandesAffichees = commandes.filter(c =>
    (boutiqueChoisie === 'toutes' || c.boutique_id === boutiqueChoisie) &&
    (statutChoisi === 'tous' || c.statut === statutChoisi) &&
    (recherche.trim() === '' ||
      String(c.numero).includes(recherche.trim()) ||
      (c.telephone_client ?? '').includes(recherche.trim()))
  )

  const commandesDuJour = commandes.filter(c => estAujourdhui(c.created_at))
  const nbAujourdhui = commandesDuJour.length
  const montantAujourdhui = commandesDuJour.reduce(
    (somme, c) => somme + (c.montant_encaisse ?? 0),
    0
  )
  const nbRefusees = commandes.filter(c => c.statut === 'refusee').length
  const statsLiv = statsLivreur(commandes)

  if (verification) {
    return <p style={{ padding: 16 }}>جاري التحقق...</p>
  }

  if (!ok) {
    return (
      <main style={{ padding: 16 }}>
        <h1>دخول الأدمين</h1>
        <input
          type="email"
          placeholder="الإيميل"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
        <br />
        <input
          type="password"
          placeholder="كلمة السر"
          value={motDePasse}
          onChange={e => setMotDePasse(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && connecter()}
        />{' '}
        <button onClick={connecter}>دخول</button>
        {erreurConnexion && <p style={{ color: 'red' }}>{erreurConnexion}</p>}
      </main>
    )
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>خطأ: {erreur}</p>

  return (
    <main style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>الطلبيات</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => exporterCsv(commandesAffichees)}>تصدير Excel</button>
          <button onClick={deconnecter}>خروج</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, margin: '12px 0', flexWrap: 'wrap' }}>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>طلبيات اليوم</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{nbAujourdhui}</p>
        </div>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>المبلغ المستلم اليوم</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{montantAujourdhui} DA</p>
        </div>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>المرفوضة</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{nbRefusees}</p>
        </div>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 160 }}>
          <strong>إحصائيات الموصّل</strong>
          <p style={{ margin: '4px 0' }}>المسلّمة: {statsLiv.nbLivrees}</p>
          <p style={{ margin: '4px 0' }}>المستلم: {statsLiv.montant} DA</p>
          <p style={{ margin: '4px 0' }}>المرفوضة: {statsLiv.nbRefusees}</p>
        </div>
      </div>

      <input
        placeholder="بحث برقم الطلبية أو الهاتف"
        value={recherche}
        onChange={e => setRecherche(e.target.value)}
        style={{ width: '100%', padding: 8, margin: '8px 0', boxSizing: 'border-box' }}
      />

      <select value={boutiqueChoisie} onChange={e => setBoutiqueChoisie(e.target.value)}>
        <option value="toutes">كل المحلات</option>
        {listeBoutiques.map(([id, nom]) => (
          <option key={id} value={id}>{nom}</option>
        ))}
      </select>

      <select value={statutChoisi} onChange={e => setStatutChoisi(e.target.value)}>
        <option value="tous">كل الحالات</option>
        {STATUTS.map(s => (
          <option key={s} value={s}>{LIBELLES[s]}</option>
        ))}
      </select>

      {commandesAffichees.length === 0 && <p>ما كاينش طلبيات.</p>}

      {commandesAffichees.map(c => {
        const livreur = trouverLivreur(c.adresse_livraison, livreurs)
        const livreurAssigne = livreurs.find(x => x.id === c.livreur_id)
        return (
          <section key={c.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
            <p><strong>المحل: {c.boutiques?.nom ?? '—'}</strong></p>
            <p><strong>رقم الطلبية: {c.numero_boutique ?? c.numero} ({c.boutiques?.nom})</strong></p>
            <p>
              <strong>{new Date(c.created_at).toLocaleString('fr-DZ')}</strong>
            </p>
            <p>العنوان: {c.adresse_livraison}</p>
            <a href={lienCarte(c.adresse_livraison)} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
              فتح الخريطة
            </a>
            <p>الهاتف: {c.telephone_client ?? '—'}</p>
            {livreurAssigne && <p><strong>الموصّل: {livreurAssigne.nom}</strong></p>}
            <p>المنتجات: {c.total - fraisBase(c)} DA</p>
            <p>التوصيل: {fraisBase(c)} DA</p>
            {c.surplus_livraison ? <p>زيادة التوصيل: {c.surplus_livraison} DA</p> : null}
            <p><strong>الحساب العام: {totalFinal(c)} DA</strong></p>
            <p><strong>فلوس الموزّع: {totalFinal(c)} DA</strong></p>
            {c.montant_encaisse != null && (
              <p><strong>المبلغ المستلم: {c.montant_encaisse} DA</strong></p>
            )}
            {c.raison_refus && (
              <p style={{ color: '#a00' }}>
                <strong>مرفوضة:</strong> {c.raison_refus}
                {c.note_livreur ? ` — ${c.note_livreur}` : ''}
              </p>
            )}
            {c.feedback_client && (
              <p style={{ background: '#eef', padding: 8 }}>
                <strong>رأي الزبون:</strong> {c.feedback_client}
              </p>
            )}

            <ul>
              {c.commande_items.map((l, i) => (
                <li key={i}>
                  {l.produits?.nom} × {l.quantite} ({l.prix_unitaire} DA)
                </li>
              ))}
            </ul>

            {livreur ? (
              <a
                href={lienLivreur(c, livreur)}
                onClick={() => assignerLivreur(c.id, livreur.id)}
                target="_blank"
                rel="noreferrer"
              >
                إرسال للموصّل ({livreur.nom})
              </a>
            ) : (
              <div>
                <p style={{ color: '#a00' }}>ما لقيناش موصّل تلقائياً. اختار:</p>
                {livreurs.filter(l => l.actif).map(l => (
                  <a
                    key={l.id}
                    href={lienLivreur(c, l)}
                    onClick={() => assignerLivreur(c.id, l.id)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ marginRight: 12 }}
                  >
                    إرسال لـ {l.nom}
                  </a>
                ))}
              </div>
            )}

            {MESSAGES_CLIENT[c.statut] && c.telephone_client && (
              <a href={lienClient(c)} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: 8 }}>
                إرسال للزبون
              </a>
            )}

            <label style={{ display: 'block', marginTop: 8 }}>
              الحالة:{' '}
              <select value={c.statut} onChange={e => changerStatut(c.id, e.target.value)}>
                {STATUTS.map(s => (
                  <option key={s} value={s}>{LIBELLES[s]}</option>
                ))}
              </select>
            </label>
          </section>
        )
      })}
    </main>
  )
}
