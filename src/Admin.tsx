import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Ligne = {
  quantite: number
  prix_unitaire: number
  produits: { nom: string } | null
}

type Commande = {
  id: string
  boutique_id: string
  boutiques: { nom: string } | null
  adresse_livraison: string
  total: number
  statut: string
  created_at: string
  commande_items: Ligne[]
}

const STATUTS = ['en_attente', 'acceptee', 'en_route', 'livree', 'annulee']

async function verifierAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  return !error && !!data
}

export default function Admin() {
  const [verification, setVerification] = useState(true)
  const [ok, setOk] = useState(false)
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreurConnexion, setErreurConnexion] = useState<string | null>(null)
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [boutiqueChoisie, setBoutiqueChoisie] = useState<string>('toutes')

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
      .select('id, boutique_id, adresse_livraison, total, statut, created_at, boutiques(nom), commande_items(quantite,