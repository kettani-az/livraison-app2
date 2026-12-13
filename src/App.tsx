import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Produit = { id: string; nom: string; prix: number }
type Boutique = {
  id: string
  nom: string
  adresse: string | null
  telephone: string | null
  min_livraison_gratuite: number
  frais_livraison: number
  produits: Produit[]
}
type LignePanier = {
  produit: Produit
  boutique_id: string
  boutique_nom: string
  quantite: number
}

const WHATSAPP_NUMERO = '213659286651'

const ZONES_SERVIES = ['sidi abdellah', 'sidiabdellah', 'sidi abdallah', 'سيدي عبد الله', 'سيدي عبدالله']

function zoneDesservie(adresse: string) {
  const texte = adresse.toLowerCase().replace(/\s+/g, '')
  return ZONES_SERVIES.some(z => texte.includes(z.replace(/\s+/g, '')))
}

function totalLignes(lignes: LignePanier[]) {
  return lignes.reduce((somme, l) => somme + Number(l.produit.prix) * l.quantite, 0)
}

function fraisPour(sousTotal: number, b: { min_livraison_gratuite: number; frais_livraison: number }) {
  return sousTotal >= b.min_livraison_gratuite ? 0 : b.frais_livraison
}

function grouperParBoutique(panier: LignePanier[]) {
  const groupes: Record<string, { id: string; nom: string; lignes: LignePanier[] }> = {}
  for (const l of panier) {
    if (!groupes[l.boutique_id]) {
      groupes[l.boutique_id] = { id: l.boutique_id, nom: l.boutique_nom, lignes: [] }
    }
    groupes[l.boutique_id].lignes.push(l)
  }
  return Object.values(groupes)
}

function slugDeBoutique(nom: string) {
  const correspondances: Record<string, string> = {
    'Superette Moh Prom': 'superette-moh-prom',
    'Superette Sido': 'superette-sido',
    'Quanquerie 01': 'quanquerie-01',
    'Bolangier Baraka': 'bolangier-baraka',
    'Televiseur Center': 'televiseur-center',
  }
  return correspondances[nom]
}

export default function App() {
  const slugActuel = window.location.pathname.replace(/^\//, '').replace(/\/$/, '')

  const [boutiques, setBoutiques] = useState<Boutique[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [panier, setPanier] = useState<LignePanier[]>([])
  const [adresse, setAdresse] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [telephoneClient, setTelephoneClient] = useState('')
  const [lienWhatsapp, setLienWhatsapp] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('boutiques')
      .select('id, nom, adresse, telephone, min_livraison_gratuite, frais_livraison, produits(id, nom, prix)')
      .then(({ data, error }) => {
        if (error) return setErreur(error.message)
        const tous = (data as Boutique[]) ?? []
        const choisi = tous.filter(b => slugDeBoutique(b.nom) === slugActuel)
        setBoutiques(choisi)
      })
  }, [])

  function ajouter(p: Produit, b: Boutique) {
    setPanier(actuel => {
      const existe = actuel.find(l => l.produit.id === p.id)
      if (existe) {
        return actuel.map(l =>
          l.produit.id === p.id ? { ...l, quantite: l.quantite + 1 } : l
        )
      }
      return [...actuel, { produit: p, boutique_id: b.id, boutique_nom: b.nom, quantite: 1 }]
    })
  }

  function retirer(id: string) {
    setPanier(actuel =>
      actuel
        .map(l => (l.produit.id === id ? { ...l, quantite: l.quantite - 1 } : l))
        .filter(l => l.quantite > 0)
    )
  }

  function ajouterDepuisPanier(id: string) {
    setPanier(actuel =>
      actuel.map(l => (l.produit.id === id ? { ...l, quantite: l.quantite + 1 } : l))
    )
  }

  const total = totalLignes(panier)
  const groupes = grouperParBoutique(panier)

  const fraisTotal = groupes.reduce((somme, g) => {
    const b = boutiques.find(x => x.id === g.id)
    const sous = totalLignes(g.lignes)
    return somme + (b ? fraisPour(sous, b) : 0)
  }, 0)

  async function confirmer() {
    setMessage(null)
    setLienWhatsapp(null)
    if (panier.length === 0) return setMessage('السلة خاوية.')
    if (!adresse.trim()) return setMessage('دخل عنوان التوصيل.')
    if (!telephoneClient.trim()) return setMessage('دخل رقم الهاتف.')

    const numeros: number[] = []

    for (const g of groupes) {
      const commandeId = crypto.randomUUID()
      const b = boutiques.find(x => x.id === g.id)
      const sous = totalLignes(g.lignes)
      const frais = b ? fraisPour(sous, b) : 0

      const { data: nouvelle, error } = await supabase
        .from('commandes')
        .insert({
          id: commandeId,
          boutique_id: g.id,
          adresse_livraison: adresse,
          telephone_client: telephoneClient,
          total: sous + frais,
          frais_livraison_base: frais,
        })
        .select('numero')
        .single()

      if (error) return setMessage('خطأ: ' + error.message)
      if (nouvelle) numeros.push(nouvelle.numero)

      const items = g.lignes.map(l => ({
        commande_id: commandeId,
        produit_id: l.produit.id,
        quantite: l.quantite,
        prix_unitaire: l.produit.prix,
      }))

      const { error: errItems } = await supabase.from('commande_items').insert(items)
      if (errItems) return setMessage('خطأ: ' + errItems.message)
    }

    const liste = numeros.join(', ')
    const texte = 'طلبيتي رقم ' + liste + ' تأكدت. نحب نعرف حالتها.'
    setLienWhatsapp(`https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texte)}`)

    setPanier([])
    setAdresse('')
    setTelephoneClient('')
    setMessage(`تسجلات الطلبية رقم: ${liste}`)
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>خطأ: {erreur}</p>

  return (
    <main style={{ padding: 16, display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ flex: 1 }}>
        {boutiques.length === 0 && <p>هذا المحل غير موجود.</p>}
        {boutiques.map(b => (
          <section key={b.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
            <h1>{b.nom}</h1>
            {b.telephone && (
              <p style={{ margin: '4px 0', color: '#555' }}>
                📞 {b.telephone}
              </p>
            )}
            <p>{b.adresse}</p>
            <p style={{ color: '#555' }}>
              التوصيل مجاني من {b.min_livraison_gratuite} DA، وإلا {b.frais_livraison} DA
            </p>
            <ul>
              {b.produits.map(p => (
                <li key={p.id} style={{ marginBottom: 6 }}>
                  {p.nom} — {p.prix} DA{' '}
                  <button onClick={() => ajouter(p, b)}>Ajouter</button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <aside style={{ width: 300, border: '1px solid #ccc', padding: 12, position: 'sticky', top: 16 }}>
        <h2>السلة</h2>
        {panier.length === 0 && <p>السلة خاوية.</p>}

        {groupes.map(g => {
          const b = boutiques.find(x => x.id === g.id)
          const sous = totalLignes(g.lignes)
          const frais = b ? fraisPour(sous, b) : 0
          const manque = b && frais > 0 ? b.min_livraison_gratuite - sous : 0
          return (
            <div key={g.id} style={{ marginBottom: 12 }}>
              <strong>{g.nom}</strong>
              <ul>
                {g.lignes.map(l => (
                  <li key={l.produit.id} style={{ marginBottom: 8 }}>
                    {l.produit.nom}{' '}
                    <button onClick={() => retirer(l.produit.id)}>−</button>
                    <strong style={{ margin: '0 8px' }}>{l.quantite}</strong>
                    <button onClick={() => ajouterDepuisPanier(l.produit.id)}>+</button>
                    <span style={{ marginLeft: 8 }}>
                      ({Number(l.produit.prix) * l.quantite} DA)
                    </span>
                  </li>
                ))}
              </ul>
              <p>المجموع: {sous} DA</p>
              <p>التوصيل: {frais === 0 ? 'مجاني' : `${frais} DA`}</p>
              {manque > 0 && (
                <p style={{ color: '#a50' }}>
                  زيد {manque} DA باش يولي التوصيل مجاني
                </p>
              )}
            </div>
          )
        })}

        <p><strong>المجموع الكلي: {total + fraisTotal} DA</strong></p>

        <input
          placeholder="عنوانك (اختياري التفاصيل)"
          value={adresse}
          onChange={e => setAdresse(e.target.value)}
          style={{ width: '100%', padding: 6, marginTop: 8, boxSizing: 'border-box' }}
        />
        {adresse.trim() && !zoneDesservie(adresse) && (
          <p style={{ color: '#a50', fontSize: 13, margin: '4px 0 0' }}>
            ملاحظة: التوصيل حالياً لسيدي عبد الله.
          </p>
        )}
        <input
          placeholder="رقم هاتفك (إجباري)"
          value={telephoneClient}
          onChange={e => setTelephoneClient(e.target.value)}
          style={{ width: '100%', padding: 6, marginTop: 8, boxSizing: 'border-box' }}
        />
        <button onClick={confirmer} style={{ width: '100%', marginTop: 8, padding: 8 }}>
          تأكيد الطلبية
        </button>
        {message && <p style={{ marginTop: 8 }}>{message}</p>}
        {lienWhatsapp && (
          <a
            href={lienWhatsapp}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'block', marginTop: 8 }}
          >
            إرسال عبر واتساب
          </a>
        )}
      </aside>
    </main>
  )
}