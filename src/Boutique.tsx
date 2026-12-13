import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Ligne = { quantite: number; prix_unitaire: number; produits: { nom: string } | null }

type Commande = {
  id: string
  numero: number
  adresse_livraison: string
  telephone_client: string | null
  total: number
  statut: string
  created_at: string
  frais_livraison_base: number | null
  commande_items: Ligne[]
}

const STATUTS = ['en_attente', 'acceptee', 'en_route', 'livree', 'annulee', 'refusee']

const LIBELLES: Record<string, string> = {
  en_attente: 'في الانتظار',
  acceptee: 'مقبولة',
  en_route: 'في الطريق',
  livree: 'تم التوصيل',
  annulee: 'ملغاة',
  refusee: 'مرفوضة',
}

const COLONNES = 'id, numero, adresse_livraison, telephone_client, total, statut, created_at, frais_livraison_base, commande_items(quantite, prix_unitaire, produits(nom))'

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

  async function changerStatut(id: string, statut: string) {
    await supabase.from('commandes').update({ statut }).eq('id', id)
    charger()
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

  return (
    <main style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>طلبيات المحل</h1>
        <button onClick={deconnecter}>خروج</button>
      </div>

      {commandes.length === 0 && <p>ما كاينش طلبيات.</p>}

      {commandes.map(c => (
        <section key={c.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
          <p><strong>رقم الطلبية: {c.numero}</strong></p>
          <p>{new Date(c.created_at).toLocaleString('fr-DZ')}</p>
          <p>العنوان: {c.adresse_livraison}</p>
          <p>الهاتف: {c.telephone_client ?? '—'}</p>
          <p>المنتجات: {c.total - (c.frais_livraison_base ?? 0)} DA</p>
          <p>التوصيل: {c.frais_livraison_base ?? 0} DA</p>
          <p><strong>المجموع الكلي: {c.total} DA</strong></p>

          <ul>
            {c.commande_items.map((l, i) => (
              <li key={i}>{l.produits?.nom} × {l.quantite} ({l.prix_unitaire} DA)</li>
            ))}
          </ul>

          <label>
            الحالة:{' '}
            <select value={c.statut} onChange={e => changerStatut(c.id, e.target.value)}>
              {STATUTS.map(s => (
                <option key={s} value={s}>{LIBELLES[s]}</option>
              ))}
            </select>
          </label>
        </section>
      ))}
    </main>
  )
}