import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Ligne = { quantite: number; prix_unitaire: number; produits: { nom: string } | null }

type Commande = {
  id: string
  numero: number
  numero_boutique: number | null
  adresse_livraison: string
  telephone_client: string | null
  total: number
  statut: string
  created_at: string
  commande_items: Ligne[]
}

const LIBELLES: Record<string, string> = {
  en_attente: 'في الانتظار',
  acceptee: 'مقبولة',
  en_route: 'في الطريق',
  livree: 'تم التوصيل',
  annulee: 'ملغاة',
  refusee: 'مرفوضة',
}

const COLONNES = 'id, numero, numero_boutique, adresse_livraison, telephone_client, total, statut, created_at, commande_items(quantite, prix_unitaire, produits(nom))'

// مجموع المنتجات فقط (بدون التوصيل)
function produitsSeuls(c: Commande) {
  return c.commande_items.reduce((somme, l) => somme + Number(l.prix_unitaire) * l.quantite, 0)
}

function estAujourdhui(date: string) {
  const d = new Date(date)
  const m = new Date()
  return d.getDate() === m.getDate() && d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear()
}

export default function Boutique() {
  const [ok, setOk] = useState(false)
  const [verification, setVerification] = useState(true)
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreurConnexion, setErreurConnexion] = useState<string | null>(null)
  const [commandes, setCommandes] = useState<Commande[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setOk(!!data.session)
      setVerification(false)
    })
  }, [])

  useEffect(() => {
    if (ok) charger()
  }, [ok])

  async function charger() {
    const { data } = await supabase
      .from('commandes')
      .select(COLONNES)
      .order('created_at', { ascending: false })
    setCommandes((data as unknown as Commande[]) ?? [])
  }

  async function connecter() {
    setErreurConnexion(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse })
    if (error) return setErreurConnexion('الإيميل ولا كلمة السر غالطين.')
    setMotDePasse('')
    setOk(true)
  }

  async function deconnecter() {
    await supabase.auth.signOut()
    setOk(false)
    setCommandes([])
  }

  if (verification) return <p style={{ padding: 16 }}>جاري التحقق...</p>

  if (!ok) {
    return (
      <main style={{ padding: 16 }}>
        <h1>دخول المحل</h1>
        <input type="email" placeholder="الإيميل" value={email} onChange={e => setEmail(e.target.value)} />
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

  const aujourdhui = commandes.filter(c => estAujourdhui(c.created_at))
  const nbAujourdhui = aujourdhui.length
  const montantAujourdhui = aujourdhui
    .filter(c => c.statut === 'livree')
    .reduce((somme, c) => somme + produitsSeuls(c), 0)
  const nbRefusees = commandes.filter(c => c.statut === 'refusee').length

  return (
    <main style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>طلبيات المحل</h1>
        <button onClick={deconnecter}>خروج</button>
      </div>

      <div style={{ display: 'flex', gap: 16, margin: '12px 0', flexWrap: 'wrap' }}>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>طلبيات اليوم</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{nbAujourdhui}</p>
        </div>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>مبيعات اليوم (المسلّمة)</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{montantAujourdhui} DA</p>
        </div>
        <div style={{ border: '1px solid #ccc', padding: 12, minWidth: 140 }}>
          <strong>المرفوضة</strong>
          <p style={{ fontSize: 22, margin: '4px 0' }}>{nbRefusees}</p>
        </div>
      </div>

      {commandes.length === 0 && <p>ما كاينش طلبيات.</p>}

      {commandes.map(c => (
        <section key={c.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
          <p><strong>رقم الطلبية: {c.numero_boutique ?? c.numero}</strong></p>
          <p>{new Date(c.created_at).toLocaleString('fr-DZ')}</p>
          <p>العنوان: {c.adresse_livraison}</p>
          <p>الهاتف: {c.telephone_client ?? '—'}</p>
          <p><strong>المجموع: {produitsSeuls(c)} DA</strong></p>

          <ul>
            {c.commande_items.map((l, i) => (
              <li key={i}>{l.produits?.nom} × {l.quantite} ({l.prix_unitaire} DA)</li>
            ))}
          </ul>

          <p><strong>الحالة: {LIBELLES[c.statut] ?? c.statut}</strong></p>
        </section>
      ))}
    </main>
  )
}