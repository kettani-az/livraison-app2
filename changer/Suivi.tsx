import { useState } from 'react'
import { supabase } from './lib/supabase'

const MESSAGES: Record<string, string> = {
  en_attente: 'طلبيتك استُلمت، ونتأكدو منها قريباً.',
  acceptee: 'تم قبول طلبيتك، وجاري تجهيزها.',
  en_route: 'طلبيتك في الطريق إليك.',
  livree: 'تم توصيل طلبيتك، شكراً لك!',
  annulee: 'تم إلغاء طلبيتك، تواصل مع المحل للاستفسار.',
  refusee: 'تعذّر توصيل طلبيتك. تواصل مع المحل لمعرفة التفاصيل.',
}

type Resultat = { numero: number; statut: string; boutique_nom: string | null }

export default function Suivi() {
  const [numero, setNumero] = useState('')
  const [telephone, setTelephone] = useState('')
  const [resultat, setResultat] = useState<Resultat | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [feedbackEnvoye, setFeedbackEnvoye] = useState(false)

  async function chercher() {
    setMessage(null)
    setResultat(null)
    setFeedbackEnvoye(false)
    setFeedback('')
    if (!numero.trim() || !telephone.trim()) return setMessage('دخل رقم الطلبية ورقم الهاتف.')

    const { data, error } = await supabase.rpc('suivi_commande', {
      num: Number(numero),
      tel: telephone.trim(),
    })

    if (error) return setMessage('خطأ: ' + error.message)
    const ligne = (data as Resultat[])?.[0]
    if (!ligne) return setMessage('ما لقيناش طلبية بهاد المعلومات.')
    setResultat(ligne)
  }

  async function envoyerFeedback() {
    if (!feedback.trim() || !resultat) return
    const { error } = await supabase.rpc('envoyer_feedback', {
      num: resultat.numero,
      tel: telephone.trim(),
      message: feedback.trim(),
    })
    if (error) return setMessage('خطأ: ' + error.message)
    setFeedbackEnvoye(true)
    setFeedback('')
  }

  const peutDonnerAvis = resultat && (resultat.statut === 'livree' || resultat.statut === 'refusee')

  return (
    <main style={{ padding: 16, maxWidth: 420, margin: '0 auto' }}>
      <h1>تتبع طلبيتك</h1>

      <input
        placeholder="رقم الطلبية"
        value={numero}
        onChange={e => setNumero(e.target.value)}
        style={{ width: '100%', padding: 8, marginTop: 8, boxSizing: 'border-box' }}
      />
      <input
        placeholder="رقم هاتفك"
        value={telephone}
        onChange={e => setTelephone(e.target.value)}
        style={{ width: '100%', padding: 8, marginTop: 8, boxSizing: 'border-box' }}
      />
      <button onClick={chercher} style={{ width: '100%', padding: 10, marginTop: 8 }}>
        بحث
      </button>

      {message && <p style={{ marginTop: 12, color: '#a00' }}>{message}</p>}

      {resultat && (
        <section style={{ border: '1px solid #ccc', padding: 12, marginTop: 16 }}>
          <p><strong>طلبية رقم {resultat.numero}</strong></p>
          {resultat.boutique_nom && <p>المحل: {resultat.boutique_nom}</p>}
          <p style={{ fontSize: 18, marginTop: 8 }}>
            {MESSAGES[resultat.statut] ?? resultat.statut}
          </p>

          {peutDonnerAvis && !feedbackEnvoye && (
            <div style={{ marginTop: 16 }}>
              <p>شنو رأيك في الخدمة والموصّل؟</p>
              <textarea
                value={feedback}
                onChange={e => setFeedback(e.target.value)}
                placeholder="اكتب رأيك هنا"
                rows={3}
                style={{ width: '100%', padding: 8, boxSizing: 'border-box' }}
              />
              <button
                onClick={envoyerFeedback}
                style={{ width: '100%', padding: 8, marginTop: 8 }}
              >
                إرسال الرأي
              </button>
            </div>
          )}

          {feedbackEnvoye && <p style={{ marginTop: 12, color: '#060' }}>شكراً على رأيك!</p>}
        </section>
      )}
    </main>
  )
}